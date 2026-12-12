import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  createCustomerAdmin,
  createGalleryItemAdmin,
  createOfferAdmin,
  createOrderServer,
  createPublicReview,
  createReservation,
  deleteCustomerAdmin,
  deleteGalleryItemAdmin,
  deleteOfferAdmin,
  deleteOrderAdmin,
  deleteReviewAdmin,
  getAdminOverviewStats,
  getAdminPreferences,
  getAdminProfile,
  getAllCategories,
  getDb,
  getMenuItems,
  getPublicCategories,
  getPublicSiteConfig,
  getReservationById,
  getRestaurantSettings,
  getSlotAvailabilityForDate,
  listCustomersAdmin,
  listGalleryItems,
  listOffersAdmin,
  listOrdersAdmin,
  listReservationsAdmin,
  listReviews,
  logAdminActivity,
  OrderValidationError,
  ReservationConflictError,
  updateAdminPreferences,
  updateCustomerAdmin,
  updateGalleryItemAdmin,
  updateOfferAdmin,
  updateOrderAdmin,
  updateReviewAdmin,
  upsertAdminProfile,
  validateOfferCode,
  verifyPublicBookingLookup,
} from './db.ts';
import { realtimeHub } from './realtime.ts';
import {
  AsyncConcurrencyGate,
  detectImageMagicMime,
  getSessionSecret,
  hashPasswordAsync,
  hasPrototypePollutionKeys,
  invalidateAllPriorSessions,
  revokeSessionToken,
  signBookingWatchToken,
  signSessionToken,
  SlidingWindowRateLimiter,
  timingSafeStringMatch,
  verifyPasswordAsync,
  verifySessionToken,
  type SessionTokenPayload,
} from './security.ts';
import {
  adminOrderCreateSchema,
  adminOrderUpdateSchema,
  adminPasswordSchema,
  adminPreferencesSchema,
  adminReviewUpdateSchema,
  customerInputSchema,
  deskLoginSchema,
  galleryItemInputSchema,
  menuCategoryInputSchema,
  menuItemInputSchema,
  offerBaseSchema,
  offerInputSchema,
  offerValidateSchema,
  publicOrderInputSchema,
  publicReviewInputSchema,
  reservationEditSchema,
  reservationInputSchema,
  reservationStatusUpdateSchema,
  restaurantSettingsUpdateSchema,
} from '../utils/validation.ts';
import { isValidReservationDateString } from '../utils/reservationAvailability.ts';

export interface AuthenticatedRequest extends Request {
  admin?: SessionTokenPayload;
}

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MIME_TO_EXT: Record<'image/jpeg' | 'image/png' | 'image/webp', string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
    files: 1,
  },
});

const globalApiLimiter = new SlidingWindowRateLimiter(300, 60 * 1000, 15_000);
const reservationLimiter = new SlidingWindowRateLimiter(12, 15 * 60 * 1000, 15_000);
const lookupLimiter = new SlidingWindowRateLimiter(25, 10 * 60 * 1000, 15_000);
const orderLimiter = new SlidingWindowRateLimiter(12, 15 * 60 * 1000, 15_000);
const reviewLimiter = new SlidingWindowRateLimiter(6, 15 * 60 * 1000, 15_000);
const loginLimiter = new SlidingWindowRateLimiter(15, 15 * 60 * 1000, 15_000);
const authConcurrencyGate = new AsyncConcurrencyGate(64, 1500);

function getClientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token, getSessionSecret());
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }

  const profile = getAdminProfile();
  if (!profile || profile.id !== payload.sub || profile.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges revoked or unavailable.' });
    return;
  }

  req.admin = payload;
  next();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security Headers Middleware
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    // Strict CORS: never wildcard on API routes; only echo allowed origin
    const origin = req.headers.origin;
    const configuredUrl = process.env.APP_URL?.trim();
    const hostHeader = req.headers.host;
    const allowedOrigins = new Set<string>();
    if (configuredUrl && configuredUrl !== 'MY_APP_URL') {
      try {
        allowedOrigins.add(new URL(configuredUrl).origin);
      } catch {
        // ignore invalid APP_URL
      }
    }
    if (hostHeader) {
      allowedOrigins.add(`http://${hostHeader}`);
      allowedOrigins.add(`https://${hostHeader}`);
    }
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }

    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' https://maps.googleapis.com https://maps.gstatic.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob: https:",
          "connect-src 'self' ws: wss: https://maps.googleapis.com https://maps.gstatic.com",
          "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://*.run.app",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      );
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use(express.json({ limit: '100kb', strict: true }));

  // Reject prototype-pollution payloads & enforce global API rate ceiling
  app.use('/api', (req, res, next) => {
    if (req.path !== '/health') {
      const rate = globalApiLimiter.consume(`api:${getClientIp(req)}`);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        res.status(429).json({
          error: `Rate limit exceeded. Please wait ${rate.retryAfterSec} seconds.`,
        });
        return;
      }
    }
    if (hasPrototypePollutionKeys(req.body) || hasPrototypePollutionKeys(req.query)) {
      res.status(400).json({ error: 'Invalid request payload keys.' });
      return;
    }
    next();
  });

  // Serve uploaded images safely
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      fallthrough: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    })
  );

  // ==================== PUBLIC API ROUTES ====================

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/settings', (_req, res) => {
    try {
      res.json(getRestaurantSettings());
    } catch (err) {
      console.error('Settings read error:', err);
      res.status(500).json({ error: 'Unable to load restaurant information.' });
    }
  });

  app.get('/api/menu', (req, res) => {
    try {
      const categories = getPublicCategories();
      const allPublicItems = getMenuItems(false);
      const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const items = categoryFilter
        ? allPublicItems.filter((item) => item.category_id === categoryFilter)
        : allPublicItems;
      res.json({ categories, items });
    } catch (err) {
      console.error('Menu read error:', err);
      res.status(500).json({ error: 'Unable to load menu.' });
    }
  });

  app.get('/api/public-config', (_req, res) => {
    try {
      res.json(getPublicSiteConfig());
    } catch (err) {
      console.error('Public config read error:', err);
      res.status(500).json({ error: 'Unable to load site configuration.' });
    }
  });

  app.get('/api/gallery', (_req, res) => {
    try {
      res.json(listGalleryItems(true));
    } catch (err) {
      console.error('Public gallery read error:', err);
      res.status(500).json({ error: 'Unable to load gallery.' });
    }
  });

  app.get('/api/reviews', (_req, res) => {
    try {
      res.json(listReviews(true));
    } catch (err) {
      console.error('Public reviews read error:', err);
      res.status(500).json({ error: 'Unable to load guest reviews.' });
    }
  });

  app.post('/api/reviews', (req, res) => {
    const ip = getClientIp(req);
    const rate = reviewLimiter.consume(`rev:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many review submissions. Please try again in ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const parsed = publicReviewInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid review details.',
      });
      return;
    }
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      res.status(400).json({ error: 'Submission rejected.' });
      return;
    }

    try {
      const review = createPublicReview({
        customer_name: parsed.data.customer_name,
        rating: parsed.data.rating,
        dish_or_visit: parsed.data.dish_or_visit,
        comment: parsed.data.comment,
      });
      res.status(201).json({ review });
    } catch (err) {
      console.error('Review create error:', err);
      res.status(500).json({ error: 'Unable to save guest feedback right now.' });
    }
  });

  app.post('/api/offers/validate', (req, res) => {
    const ip = getClientIp(req);
    const rate = orderLimiter.consume(`offer:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many promo code attempts. Please try again in ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const parsed = offerValidateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please enter a valid promo code.',
      });
      return;
    }

    try {
      const validated = validateOfferCode(parsed.data.code, parsed.data.subtotal);
      res.json({
        valid: true,
        code: validated.code,
        title: validated.title,
        discountPercent: validated.discountPercent,
        discountAmount: validated.discountAmount,
      });
    } catch (err) {
      if (err instanceof OrderValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Offer validate error:', err);
      res.status(500).json({ error: 'Unable to validate promo code right now.' });
    }
  });

  app.post('/api/orders', (req, res) => {
    const ip = getClientIp(req);
    const rate = orderLimiter.consume(`order:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many order attempts. Please try again in ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const parsed = publicOrderInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid order details.',
      });
      return;
    }

    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      res.status(400).json({ error: 'Submission rejected.' });
      return;
    }

    try {
      const order = createOrderServer({
        customerName: parsed.data.customer_name,
        customerPhone: parsed.data.phone,
        customerEmail: parsed.data.email || '',
        diningMode: parsed.data.dining_mode,
        tableOrAddress: parsed.data.table_or_address,
        paymentMethod: parsed.data.payment_method,
        couponCode: parsed.data.coupon_code || undefined,
        items: parsed.data.items.map((i) => ({
          menuItemId: i.menu_item_id,
          quantity: i.quantity,
        })),
      });
      res.status(201).json({ order });
    } catch (err) {
      if (err instanceof OrderValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Public order create error:', err);
      res.status(500).json({ error: 'Unable to place your order right now.' });
    }
  });

  app.get('/api/reservations/availability', (req, res) => {
    const rawDate =
      typeof req.query.date === 'string' && req.query.date.trim()
        ? req.query.date.trim()
        : new Date().toISOString().slice(0, 10);

    if (!isValidReservationDateString(rawDate)) {
      res.status(400).json({ error: 'Please select a valid date within the next 180 days.' });
      return;
    }

    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json(getSlotAvailabilityForDate(rawDate));
    } catch (err) {
      console.error('Availability read error:', err);
      res.status(500).json({ error: 'Unable to check table availability right now.' });
    }
  });

  app.get('/api/reservations/status', (req, res) => {
    const ip = getClientIp(req);
    const rate = lookupLimiter.consume(`lookup:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many status checks. Please wait ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
    if (!code || code.length > 20 || !phone || phone.replace(/\D/g, '').length < 4) {
      res.status(400).json({
        error: 'Please enter your reference code and at least the last 4 digits of your phone number.',
      });
      return;
    }

    try {
      const booking = verifyPublicBookingLookup(code, phone);
      if (!booking) {
        res.status(404).json({
          error: 'No matching reservation found for that reference code and phone number.',
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        booking: {
          ...booking,
          watchToken: signBookingWatchToken(booking.confirmation_code),
        },
      });
    } catch (err) {
      console.error('Reservation status lookup error:', err);
      res.status(500).json({ error: 'Unable to verify reservation status right now.' });
    }
  });

  app.post('/api/reservations', (req, res) => {
    if (!getPublicSiteConfig().onlineReservationsEnabled) {
      res.status(403).json({
        error: 'Online table reservations are currently paused. Please call our concierge directly.',
      });
      return;
    }

    const ip = getClientIp(req);
    const rate = reservationLimiter.consume(`res:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many reservation requests. Please try again in ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const parsed = reservationInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid reservation details.',
      });
      return;
    }

    // Honeypot check: silently reject bots without creating records
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      res.status(400).json({ error: 'Submission rejected.' });
      return;
    }

    try {
      const created = createReservation({
        customer_name: parsed.data.customer_name,
        phone: parsed.data.phone,
        email: parsed.data.email ? parsed.data.email : null,
        reservation_date: parsed.data.reservation_date,
        reservation_time: parsed.data.reservation_time,
        guest_count: parsed.data.guest_count,
        special_requests: parsed.data.special_requests || null,
      });

      realtimeHub.broadcastReservationCreated(created);

      res.status(201).json({
        reservation: {
          id: created.id,
          confirmation_code: created.confirmation_code,
          status: created.status,
          reservation_date: created.reservation_date,
          reservation_time: created.reservation_time,
          guest_count: created.guest_count,
        },
        watchToken: signBookingWatchToken(created.confirmation_code),
      });
    } catch (err) {
      if (err instanceof ReservationConflictError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Reservation create error:', err);
      res.status(500).json({ error: 'Unable to save reservation right now.' });
    }
  });

  // ==================== ADMIN AUTH ROUTES ====================

  app.get('/api/auth/status', (_req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const profile = getAdminProfile();
    res.json({
      envConfigured: Boolean(envPasscode),
      hasClaimedAdmin: Boolean(profile?.password_hash),
      hasRecoveryKey: Boolean(process.env.ADMIN_RECOVERY_KEY?.trim()),
    });
  });

  app.post('/api/auth/setup', async (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({
        error: 'Administrator passcode is managed via server environment configuration.',
      });
      return;
    }

    const existing = getAdminProfile();
    if (existing?.password_hash) {
      res.status(409).json({
        error: 'Administrator account has already been initialized. Please sign in.',
      });
      return;
    }

    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const passwordRaw = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }

    const pwCheck = adminPasswordSchema.safeParse(passwordRaw);
    if (!pwCheck.success) {
      res.status(400).json({ error: pwCheck.error.issues[0]?.message || 'Invalid password.' });
      return;
    }

    const passwordHash = await hashPasswordAsync(pwCheck.data);
    const admin = upsertAdminProfile(emailRaw, passwordHash);
    logAdminActivity(admin.id, 'ADMIN_SETUP_CLAIMED', 'profile', admin.id, emailRaw);

    const { token, expiresAt } = signSessionToken({
      id: admin.id,
      email: admin.email,
      role: 'admin',
    });

    res.status(201).json({
      token,
      expiresAt,
      admin: { id: admin.id, email: admin.email, role: 'admin' },
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const ip = getClientIp(req);
    const rate = loginLimiter.consume(`login:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many login attempts. Please wait ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const passwordRaw = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!passwordRaw) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const gated = await authConcurrencyGate.run(async () => {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const profile = getAdminProfile();

      if (envPasscode) {
        if (!timingSafeStringMatch(passwordRaw, envPasscode)) {
          if (profile) {
            logAdminActivity(profile.id, 'AUTH_LOGIN_FAILED', 'profile', profile.id, 'env_passcode');
          }
          return { ok: false as const, status: 401, error: 'Invalid administrator credentials.' };
        }
        const targetEmail = emailRaw || profile?.email || 'admin@alauddinhotel.in';
        const ensuredProfile = profile ?? upsertAdminProfile(targetEmail, null);
        logAdminActivity(
          ensuredProfile.id,
          'AUTH_LOGIN_SUCCESS',
          'profile',
          ensuredProfile.id,
          ensuredProfile.email
        );
        const { token, expiresAt } = signSessionToken({
          id: ensuredProfile.id,
          email: ensuredProfile.email,
          role: 'admin',
        });
        return {
          ok: true as const,
          payload: {
            token,
            expiresAt,
            admin: { id: ensuredProfile.id, email: ensuredProfile.email, role: 'admin' as const },
          },
        };
      }

      if (!profile?.password_hash) {
        return {
          ok: false as const,
          status: 400,
          error: 'Administrator account is not yet initialized.',
        };
      }

      const emailMatches = !emailRaw || timingSafeStringMatch(emailRaw, profile.email.toLowerCase());
      const passwordMatches = await verifyPasswordAsync(passwordRaw, profile.password_hash);

      if (!emailMatches || !passwordMatches) {
        logAdminActivity(profile.id, 'AUTH_LOGIN_FAILED', 'profile', profile.id, emailRaw || 'unknown');
        return { ok: false as const, status: 401, error: 'Invalid administrator credentials.' };
      }

      logAdminActivity(profile.id, 'AUTH_LOGIN_SUCCESS', 'profile', profile.id, profile.email);
      const { token, expiresAt } = signSessionToken({
        id: profile.id,
        email: profile.email,
        role: 'admin',
      });
      return {
        ok: true as const,
        payload: {
          token,
          expiresAt,
          admin: { id: profile.id, email: profile.email, role: 'admin' as const },
        },
      };
    });

    if (!gated.ok) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ error: 'Authentication server is momentarily busy. Please retry.' });
      return;
    }

    if (!gated.value.ok) {
      res.status(gated.value.status).json({ error: gated.value.error });
      return;
    }

    res.json(gated.value.payload);
  });

  app.post('/api/auth/desk-login', async (req, res) => {
    const ip = getClientIp(req);
    const rate = loginLimiter.consume(`desk-login:${ip}`);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many login attempts. Please wait ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const parsed = deskLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Name and Admin Desk password are required.',
      });
      return;
    }

    const gated = await authConcurrencyGate.run(async () => {
      const expectedDeskName = (
        process.env.ADMIN_DESK_NAME?.trim() || 'alauddin hotel'
      )
        .toLowerCase()
        .replace(/\s+/g, ' ');
      const providedName = parsed.data.name.toLowerCase().replace(/\s+/g, ' ');
      const nameMatches = timingSafeStringMatch(providedName, expectedDeskName);

      const envDeskPassword = process.env.ADMIN_DESK_PASSWORD?.trim();
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const profile = getAdminProfile();

      let passwordMatches = false;
      if (envDeskPassword) {
        passwordMatches = timingSafeStringMatch(parsed.data.password, envDeskPassword);
      } else if (profile?.password_hash) {
        passwordMatches = await verifyPasswordAsync(parsed.data.password, profile.password_hash);
      } else if (envPasscode) {
        passwordMatches = timingSafeStringMatch(parsed.data.password, envPasscode);
      }

      if (!nameMatches || !passwordMatches) {
        if (profile) {
          logAdminActivity(
            profile.id,
            'AUTH_DESK_LOGIN_FAILED',
            'profile',
            profile.id,
            parsed.data.name
          );
        }
        return {
          ok: false as const,
          status: 401,
          error: 'Invalid Name or Admin Desk Password. Please check your credentials.',
        };
      }

      const ensuredProfile = profile ?? upsertAdminProfile('admin@alauddinhotel.in', null);
      logAdminActivity(
        ensuredProfile.id,
        'AUTH_DESK_LOGIN_SUCCESS',
        'profile',
        ensuredProfile.id,
        parsed.data.name
      );

      const { token, expiresAt } = signSessionToken({
        id: ensuredProfile.id,
        email: ensuredProfile.email,
        role: 'admin',
      });

      return {
        ok: true as const,
        payload: {
          token,
          expiresAt,
          admin: { id: ensuredProfile.id, email: ensuredProfile.email, role: 'admin' as const },
        },
      };
    });

    if (!gated.ok) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ error: 'Authentication server is momentarily busy. Please retry.' });
      return;
    }

    if (!gated.value.ok) {
      res.status(gated.value.status).json({ error: gated.value.error });
      return;
    }

    res.json(gated.value.payload);
  });

  app.post('/api/auth/recover', async (req, res) => {
    const ip = getClientIp(req);
    const rate = loginLimiter.consume(`recover:${ip}`);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many recovery attempts. Try again later.' });
      return;
    }

    const recoveryKey = process.env.ADMIN_RECOVERY_KEY?.trim();
    if (!recoveryKey) {
      res.status(403).json({
        error:
          'Password recovery requires ADMIN_RECOVERY_KEY to be configured on the server. Update it in environment secrets or contact your system owner.',
      });
      return;
    }

    const providedKey = typeof req.body?.recoveryKey === 'string' ? req.body.recoveryKey.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!providedKey || !timingSafeStringMatch(providedKey, recoveryKey)) {
      res.status(401).json({ error: 'Invalid server recovery key.' });
      return;
    }

    const pwCheck = adminPasswordSchema.safeParse(newPassword);
    if (!pwCheck.success) {
      res.status(400).json({ error: pwCheck.error.issues[0]?.message || 'Invalid password.' });
      return;
    }

    const profile = getAdminProfile();
    const targetEmail = profile?.email || 'admin@alauddinhotel.in';
    const nextHash = await hashPasswordAsync(pwCheck.data);
    const updated = upsertAdminProfile(targetEmail, nextHash);
    invalidateAllPriorSessions();
    logAdminActivity(updated.id, 'AUTH_PASSWORD_RECOVERED', 'profile', updated.id, targetEmail);

    res.json({ ok: true, message: 'Administrator password updated. You may now sign in.' });
  });

  app.post('/api/auth/change-password', requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (process.env.ADMIN_DESK_PASSWORD?.trim()) {
      res.status(400).json({
        error: 'Password is managed by ADMIN_DESK_PASSWORD in server environment secrets.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const profile = getAdminProfile();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const matchesHash = profile?.password_hash
      ? await verifyPasswordAsync(currentPassword, profile.password_hash)
      : false;
    const matchesEnv = Boolean(
      envPasscode && timingSafeStringMatch(currentPassword, envPasscode)
    );
    if (!profile || (!matchesHash && !matchesEnv)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const pwCheck = adminPasswordSchema.safeParse(newPassword);
    if (!pwCheck.success) {
      res.status(400).json({ error: pwCheck.error.issues[0]?.message || 'Invalid new password.' });
      return;
    }

    const nextHash = await hashPasswordAsync(pwCheck.data);
    upsertAdminProfile(profile.email, nextHash);
    invalidateAllPriorSessions();
    logAdminActivity(profile.id, 'AUTH_PASSWORD_CHANGED', 'profile', profile.id, profile.email);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', requireAdmin, (req: AuthenticatedRequest, res) => {
    if (req.admin) {
      revokeSessionToken(req.admin);
      logAdminActivity(req.admin.sub, 'AUTH_LOGOUT', 'profile', req.admin.sub, req.admin.email);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({
      admin: {
        id: req.admin!.sub,
        email: req.admin!.email,
        role: req.admin!.role,
      },
      expiresAt: req.admin!.exp,
    });
  });

  // ==================== PROTECTED ADMIN API ROUTES ====================

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    try {
      res.json(getAdminOverviewStats());
    } catch (err) {
      console.error('Admin overview error:', err);
      res.status(500).json({ error: 'Unable to load dashboard metrics.' });
    }
  });

  app.get('/api/admin/categories', requireAdmin, (_req, res) => {
    res.json(getAllCategories());
  });

  app.post('/api/admin/categories', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = menuCategoryInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category.' });
      return;
    }
    const db = getDb();
    const id = `cat-${crypto.randomUUID().slice(0, 8)}`;
    try {
      db.prepare(
        'INSERT INTO menu_categories (id, name, display_order, is_active) VALUES (?, ?, ?, ?)'
      ).run(id, parsed.data.name, parsed.data.display_order, parsed.data.is_active ? 1 : 0);
      logAdminActivity(req.admin!.sub, 'CATEGORY_CREATED', 'menu_category', id, parsed.data.name);
      res.status(201).json({ id, ...parsed.data });
    } catch {
      res.status(409).json({ error: 'A category with this name already exists.' });
    }
  });

  app.patch('/api/admin/categories/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = menuCategoryInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category.' });
      return;
    }
    const db = getDb();
    const result = db
      .prepare(
        'UPDATE menu_categories SET name = ?, display_order = ?, is_active = ? WHERE id = ?'
      )
      .run(
        parsed.data.name,
        parsed.data.display_order,
        parsed.data.is_active ? 1 : 0,
        req.params.id
      );
    if (result.changes === 0) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    logAdminActivity(
      req.admin!.sub,
      'CATEGORY_UPDATED',
      'menu_category',
      req.params.id,
      parsed.data.name
    );
    res.json({ id: req.params.id, ...parsed.data });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const existing = db
      .prepare('SELECT id, name FROM menu_categories WHERE id = ?')
      .get(req.params.id) as { id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    db.prepare('DELETE FROM menu_categories WHERE id = ?').run(req.params.id);
    logAdminActivity(req.admin!.sub, 'CATEGORY_DELETED', 'menu_category', existing.id, existing.name);
    res.json({ ok: true });
  });

  app.get('/api/admin/menu', requireAdmin, (_req, res) => {
    res.json(getMenuItems(true));
  });

  app.post('/api/admin/menu', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = menuItemInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid menu item.' });
      return;
    }
    const db = getDb();
    const cat = db
      .prepare('SELECT id FROM menu_categories WHERE id = ?')
      .get(parsed.data.category_id);
    if (!cat) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }
    const id = `dish-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO menu_items (
        id, category_id, name, description, price, image_url,
        is_available, is_featured, is_non_veg, display_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      parsed.data.category_id,
      parsed.data.name,
      parsed.data.description,
      parsed.data.price,
      parsed.data.image_url,
      parsed.data.is_available ? 1 : 0,
      parsed.data.is_featured ? 1 : 0,
      parsed.data.is_non_veg ? 1 : 0,
      parsed.data.display_order
    );
    logAdminActivity(req.admin!.sub, 'MENU_ITEM_CREATED', 'menu_item', id, parsed.data.name);
    res.status(201).json({ id, ...parsed.data });
  });

  app.patch('/api/admin/menu/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = menuItemInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid menu item.' });
      return;
    }
    const db = getDb();
    const cat = db
      .prepare('SELECT id FROM menu_categories WHERE id = ?')
      .get(parsed.data.category_id);
    if (!cat) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }
    const result = db
      .prepare(
        `UPDATE menu_items
         SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
             is_available = ?, is_featured = ?, is_non_veg = ?, display_order = ?,
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(
        parsed.data.category_id,
        parsed.data.name,
        parsed.data.description,
        parsed.data.price,
        parsed.data.image_url,
        parsed.data.is_available ? 1 : 0,
        parsed.data.is_featured ? 1 : 0,
        parsed.data.is_non_veg ? 1 : 0,
        parsed.data.display_order,
        req.params.id
      );

    if (result.changes === 0) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    logAdminActivity(
      req.admin!.sub,
      'MENU_ITEM_UPDATED',
      'menu_item',
      req.params.id,
      parsed.data.name
    );
    res.json({ id: req.params.id, ...parsed.data });
  });

  app.delete('/api/admin/menu/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const existing = db
      .prepare('SELECT id, name FROM menu_items WHERE id = ?')
      .get(req.params.id) as { id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id);
    logAdminActivity(req.admin!.sub, 'MENU_ITEM_DELETED', 'menu_item', existing.id, existing.name);
    res.json({ ok: true });
  });

  app.get('/api/admin/reservations', requireAdmin, (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';

    const data = listReservationsAdmin({ search, status, date, page, pageSize });
    res.json({ ...data, page, pageSize });
  });

  app.patch('/api/admin/reservations/:id/status', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = reservationStatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reservation status.' });
      return;
    }
    const db = getDb();
    const existing = db
      .prepare('SELECT id, confirmation_code, status, reservation_date FROM reservations WHERE id = ?')
      .get(req.params.id) as
      | { id: string; confirmation_code: string; status: string; reservation_date: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(
      parsed.data.status,
      req.params.id
    );
    logAdminActivity(
      req.admin!.sub,
      `RESERVATION_${parsed.data.status.toUpperCase()}`,
      'reservation',
      existing.id,
      `${existing.confirmation_code}: ${existing.status} -> ${parsed.data.status}`
    );
    const updated = getReservationById(existing.id);
    if (updated) {
      realtimeHub.broadcastReservationUpdated(updated, existing.reservation_date);
    }
    res.json({ id: existing.id, status: parsed.data.status });
  });

  app.patch('/api/admin/reservations/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = reservationEditSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reservation details.' });
      return;
    }
    const db = getDb();
    const existing = db
      .prepare('SELECT id, confirmation_code, reservation_date FROM reservations WHERE id = ?')
      .get(req.params.id) as
      | { id: string; confirmation_code: string; reservation_date: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    db.prepare(
      `UPDATE reservations
       SET customer_name = ?, phone = ?, email = ?, reservation_date = ?,
           reservation_time = ?, guest_count = ?, special_requests = ?, status = ?
       WHERE id = ?`
    ).run(
      parsed.data.customer_name,
      parsed.data.phone,
      parsed.data.email || null,
      parsed.data.reservation_date,
      parsed.data.reservation_time,
      parsed.data.guest_count,
      parsed.data.special_requests || null,
      parsed.data.status,
      req.params.id
    );
    logAdminActivity(
      req.admin!.sub,
      'RESERVATION_UPDATED',
      'reservation',
      existing.id,
      `${existing.confirmation_code}: ${parsed.data.customer_name}`
    );
    const updated = getReservationById(existing.id);
    if (updated) {
      realtimeHub.broadcastReservationUpdated(updated, existing.reservation_date);
    }
    res.json(updated ?? { id: existing.id, ...parsed.data });
  });

  app.delete('/api/admin/reservations/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const existing = db
      .prepare('SELECT id, confirmation_code, reservation_date FROM reservations WHERE id = ?')
      .get(req.params.id) as
      | { id: string; confirmation_code: string; reservation_date: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    db.prepare('DELETE FROM reservations WHERE id = ?').run(req.params.id);
    logAdminActivity(
      req.admin!.sub,
      'RESERVATION_DELETED',
      'reservation',
      existing.id,
      existing.confirmation_code
    );
    realtimeHub.broadcastReservationDeleted({
      id: existing.id,
      confirmation_code: existing.confirmation_code,
      reservation_date: existing.reservation_date,
    });
    res.json({ ok: true });
  });

  app.patch('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = restaurantSettingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings.' });
      return;
    }
    const db = getDb();
    db.prepare(
      `UPDATE restaurant_settings
       SET restaurant_name = ?, logo_url = ?, address = ?, phone = ?, whatsapp_number = ?,
           email = ?, opening_hours = ?, hero_heading = ?, hero_description = ?,
           about_story = ?, social_links = ?, updated_at = datetime('now')
       WHERE id = 'default'`
    ).run(
      parsed.data.restaurant_name,
      parsed.data.logo_url,
      parsed.data.address,
      parsed.data.phone,
      parsed.data.whatsapp_number,
      parsed.data.email,
      parsed.data.opening_hours,
      parsed.data.hero_heading,
      parsed.data.hero_description,
      parsed.data.about_story,
      JSON.stringify(parsed.data.social_links)
    );
    logAdminActivity(
      req.admin!.sub,
      'SETTINGS_UPDATED',
      'restaurant_settings',
      'default',
      parsed.data.restaurant_name
    );
    res.json(getRestaurantSettings());
  });

  app.get('/api/admin/activity', requireAdmin, (_req, res) => {
    const stats = getAdminOverviewStats();
    res.json(stats.recentActivity);
  });

  // ---- Orders Management (Protected) ----
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    res.json(listOrdersAdmin());
  });

  app.post('/api/admin/orders', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = adminOrderCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
      return;
    }
    try {
      const created = createOrderServer({
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        customerEmail: parsed.data.customerEmail || '',
        diningMode: parsed.data.diningMode,
        tableOrAddress: parsed.data.tableOrAddress,
        paymentMethod: parsed.data.paymentMethod,
        couponCode: parsed.data.couponCode || undefined,
        items: parsed.data.items,
        allowUnavailable: true,
      });
      logAdminActivity(
        req.admin!.sub,
        'ORDER_CREATED',
        'order',
        created.id,
        `#${created.orderCode} (${created.customerName})`
      );
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof OrderValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Admin order create error:', err);
      res.status(500).json({ error: 'Unable to create order.' });
    }
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = adminOrderUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order update.' });
      return;
    }
    const updated = updateOrderAdmin(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    logAdminActivity(
      req.admin!.sub,
      'ORDER_UPDATED',
      'order',
      updated.id,
      `#${updated.orderCode}: ${updated.status} / ${updated.paymentStatus}`
    );
    res.json(updated);
  });

  app.delete('/api/admin/orders/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const deleted = deleteOrderAdmin(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'ORDER_DELETED', 'order', req.params.id, req.params.id);
    res.json({ ok: true });
  });

  // ---- Customers CRM (Protected) ----
  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    res.json(listCustomersAdmin());
  });

  app.post('/api/admin/customers', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = customerInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid customer details.' });
      return;
    }
    const created = createCustomerAdmin({
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || '',
      tier: parsed.data.tier,
      notes: parsed.data.notes || '',
    });
    logAdminActivity(req.admin!.sub, 'CUSTOMER_CREATED', 'customer', created.id, created.name);
    res.status(201).json(created);
  });

  app.patch('/api/admin/customers/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = customerInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid customer details.' });
      return;
    }
    const updated = updateCustomerAdmin(req.params.id, {
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || '',
      tier: parsed.data.tier,
      notes: parsed.data.notes || '',
    });
    if (!updated) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'CUSTOMER_UPDATED', 'customer', updated.id, updated.name);
    res.json(updated);
  });

  app.delete('/api/admin/customers/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const deleted = deleteCustomerAdmin(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'CUSTOMER_DELETED', 'customer', req.params.id, req.params.id);
    res.json({ ok: true });
  });

  // ---- Offers & Discounts (Protected) ----
  app.get('/api/admin/offers', requireAdmin, (_req, res) => {
    res.json(listOffersAdmin());
  });

  app.post('/api/admin/offers', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = offerInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid offer details.' });
      return;
    }
    try {
      const created = createOfferAdmin(parsed.data);
      logAdminActivity(req.admin!.sub, 'OFFER_CREATED', 'offer', created.id, created.code);
      res.status(201).json(created);
    } catch {
      res.status(409).json({ error: 'An offer with this coupon code already exists.' });
    }
  });

  app.patch('/api/admin/offers/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const partialSchema = offerBaseSchema.partial().refine(
      (v) => !v.startDate || !v.endDate || v.endDate >= v.startDate,
      { message: 'End date must be on or after start date.' }
    );
    const parsed = partialSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid offer update.' });
      return;
    }
    try {
      const updated = updateOfferAdmin(req.params.id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Offer not found.' });
        return;
      }
      logAdminActivity(req.admin!.sub, 'OFFER_UPDATED', 'offer', updated.id, updated.code);
      res.json(updated);
    } catch {
      res.status(409).json({ error: 'An offer with this coupon code already exists.' });
    }
  });

  app.delete('/api/admin/offers/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const deleted = deleteOfferAdmin(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'OFFER_DELETED', 'offer', req.params.id, req.params.id);
    res.json({ ok: true });
  });

  // ---- Gallery Management (Protected) ----
  app.get('/api/admin/gallery', requireAdmin, (_req, res) => {
    res.json(listGalleryItems(false));
  });

  app.post('/api/admin/gallery', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = galleryItemInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery item.' });
      return;
    }
    const created = createGalleryItemAdmin(parsed.data);
    logAdminActivity(req.admin!.sub, 'GALLERY_CREATED', 'gallery', created.id, created.title);
    res.status(201).json(created);
  });

  app.patch('/api/admin/gallery/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = galleryItemInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery update.' });
      return;
    }
    const updated = updateGalleryItemAdmin(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Gallery item not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'GALLERY_UPDATED', 'gallery', updated.id, updated.title);
    res.json(updated);
  });

  app.delete('/api/admin/gallery/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const deleted = deleteGalleryItemAdmin(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Gallery item not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'GALLERY_DELETED', 'gallery', req.params.id, req.params.id);
    res.json({ ok: true });
  });

  // ---- Reviews & Feedback (Protected) ----
  app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
    res.json(listReviews(false));
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = adminReviewUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review update.' });
      return;
    }
    const updated = updateReviewAdmin(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    logAdminActivity(
      req.admin!.sub,
      'REVIEW_MODERATED',
      'review',
      updated.id,
      `${updated.customerName}: ${updated.status}`
    );
    res.json(updated);
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const deleted = deleteReviewAdmin(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    logAdminActivity(req.admin!.sub, 'REVIEW_DELETED', 'review', req.params.id, req.params.id);
    res.json({ ok: true });
  });

  // ---- Admin Desk Preferences (Protected) ----
  app.get('/api/admin/preferences', requireAdmin, (_req, res) => {
    res.json(getAdminPreferences());
  });

  app.patch('/api/admin/preferences', requireAdmin, (req: AuthenticatedRequest, res) => {
    const parsed = adminPreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid preferences.' });
      return;
    }
    const updated = updateAdminPreferences(parsed.data);
    logAdminActivity(
      req.admin!.sub,
      'PREFERENCES_UPDATED',
      'admin_preferences',
      'default',
      updated.adminDisplayName
    );
    res.json(updated);
  });

  app.post(
    '/api/admin/upload',
    requireAdmin,
    upload.single('image'),
    (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are allowed.' });
        return;
      }

      const detectedMime = detectImageMagicMime(file.buffer);
      if (!detectedMime || detectedMime !== file.mimetype) {
        res.status(400).json({
          error: 'File contents do not match a valid JPEG, PNG, or WebP image.',
        });
        return;
      }

      const safeFilename = `${crypto.randomUUID()}${MIME_TO_EXT[detectedMime]}`;
      const destination = path.resolve(UPLOAD_DIR, safeFilename);
      if (!destination.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(destination, file.buffer);
      const imageUrl = `/uploads/${safeFilename}`;
      logAdminActivity(req.admin!.sub, 'IMAGE_UPLOADED', 'upload', safeFilename, detectedMime);
      res.status(201).json({ image_url: imageUrl });
    }
  );

  // Unknown API endpoints return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe error handler (never expose stack traces)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: 'Upload failed: maximum allowed file size is 5 MB.' });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
