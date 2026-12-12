import {
  canAccommodateParty,
  computeDateSlotAvailability,
  isValidReservationDateString,
} from '../utils/reservationAvailability';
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
} from '../utils/validation';
import { DEFAULT_ADMIN_PREFERENCES } from '../pages/admin/adminDeskStore';
import type {
  AdminActivityLog,
  AdminCustomer,
  AdminDeskPreferences,
  AdminGalleryItem,
  AdminOffer,
  AdminOrder,
  AdminOverviewStats,
  AdminReview,
  AdminSession,
  CustomerTier,
  DateSlotAvailability,
  DiningMode,
  MenuCategory,
  MenuItem,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PublicBookingStatus,
  PublicSiteConfig,
  RealtimeServerMessage,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  ReviewStatus,
} from '../types/restaurant';

const STORAGE_KEY = 'alauddin_netlify_store_v1';
export const REALTIME_CHANNEL_NAME = 'alauddin_netlify_realtime_v1';
export const LOCAL_REALTIME_EVENT = 'alauddin:netlify-realtime';

const DEFAULT_DESK_NAME = 'alauddin hotel';
// Salted SHA-256 digest of "alauddin-desk:<password>"
const DEFAULT_PASSWORD_DIGEST =
  'b66c10419ddb3d8346a546533aed60364a813ed5a0fd00e0208b30e6e89fa3a6';

interface StaticStoreState {
  settings: RestaurantSettings;
  preferences: AdminDeskPreferences;
  adminEmail: string;
  adminPasswordDigest: string;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  reservations: Reservation[];
  customers: AdminCustomer[];
  orders: AdminOrder[];
  offers: AdminOffer[];
  gallery: AdminGalleryItem[];
  reviews: AdminReview[];
  activityLogs: AdminActivityLog[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function createId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i += 1) W[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H)
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function digestPassword(password: string): string {
  return sha256HexSync(`alauddin-desk:${password}`);
}

function createInitialStoreState(): StaticStoreState {
  const ts = nowIso();
  return {
    settings: {
      id: 'default',
      restaurant_name: 'Alauddin Hotel',
      logo_url: '',
      address: 'SH 33, Nagla Emliya, Hathras-204101, Uttar Pradesh',
      phone: '+91 11 4892 7100',
      whatsapp_number: '+91 98110 48927',
      email: 'concierge@alauddinhotel.in',
      opening_hours: 'Tuesday – Sunday · 12:30 PM – 3:30 PM & 6:30 PM – 11:30 PM (Closed Mondays)',
      hero_heading: 'Saffron, Smoke & Slow-Cooked Dum.',
      hero_description:
        'Born in the royal culinary tradition of Shahjahanabad, Alauddin Hotel pairs 24-hour saffron marinades, aged basmati, and sealed copper handi cookery in an intimate candlelit dining room.',
      about_story:
        'For three generations, the ustads of Alauddin Hotel have guarded a patient culinary discipline: never rush the embers, never grind a spice before dawn, and never break the wheat-dough seal of a dum handi before it reaches the guest’s table. Every grain of aged Dehraduni basmati is steeped in Pampore saffron milk, layered with hand-trimmed cuts marinated overnight in hung curd and stone-ground garam masala, and slow-finished over dying charcoal until steam perfumes the entire room.',
      latitude: 27.595,
      longitude: 78.051,
      social_links: {
        instagram: 'https://instagram.com',
        facebook: 'https://facebook.com',
        whatsapp: 'https://wa.me/919811048927',
      },
      updated_at: ts,
    },
    preferences: { ...DEFAULT_ADMIN_PREFERENCES },
    adminEmail: 'admin@alauddinhotel.in',
    adminPasswordDigest: DEFAULT_PASSWORD_DIGEST,
    categories: [
      { id: 'cat-chicken-biryani', name: 'Chicken Biryani', display_order: 1, is_active: true },
      { id: 'cat-chicken-korma', name: 'Chicken Korma', display_order: 2, is_active: true },
      { id: 'cat-chicken-tikka', name: 'Chicken Tikka', display_order: 3, is_active: true },
      { id: 'cat-chicken-changezi', name: 'Chicken Changezi', display_order: 4, is_active: true },
    ],
    menuItems: [
      {
        id: 'dish-chicken-biryani',
        category_id: 'cat-chicken-biryani',
        category_name: 'Chicken Biryani',
        name: 'Chicken Biryani',
        description:
          'Aged Dehraduni basmati layered with 24-hour saffron-yogurt marinated chicken, crisp birista shallots, mint, green chillies, and kewra steam-sealed in clay.',
        price: 890,
        image_url: '/assets/aistudio/image_d676ed30.webp',
        is_available: true,
        is_featured: true,
        is_non_veg: true,
        display_order: 1,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 'dish-chicken-korma',
        category_id: 'cat-chicken-korma',
        category_name: 'Chicken Korma',
        name: 'Chicken Korma',
        description:
          'Velvety blanched almond, cashew, and fried-onion gravy slow-simmered with succulent chicken, nutmeg, green cardamom, and fresh coriander.',
        price: 820,
        image_url: '/assets/aistudio/image_10b450ca.webp',
        is_available: true,
        is_featured: true,
        is_non_veg: true,
        display_order: 2,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 'dish-chicken-tikka',
        category_id: 'cat-chicken-tikka',
        category_name: 'Chicken Tikka',
        name: 'Chicken Tikka',
        description:
          'Charcoal-blistered chicken skewers marinated in Kashmiri red chilli, strained yogurt, roasted cumin, and charred capsicum, finished with fresh lime.',
        price: 760,
        image_url: '/assets/aistudio/image_a6c50878.webp',
        is_available: true,
        is_featured: true,
        is_non_veg: true,
        display_order: 3,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: 'dish-chicken-changezi',
        category_id: 'cat-chicken-changezi',
        category_name: 'Chicken Changezi',
        name: 'Chicken Changezi',
        description:
          'Old Delhi Mughlai classic of tender roasted chicken simmered in rich spiced tomato-cashew gravy, finished with fresh cream and aromatic kasuri methi.',
        price: 840,
        image_url: '/assets/aistudio/image_550c91d2.webp',
        is_available: true,
        is_featured: true,
        is_non_veg: true,
        display_order: 4,
        created_at: ts,
        updated_at: ts,
      },
    ],
    reservations: [],
    customers: [],
    orders: [],
    offers: [],
    gallery: [],
    reviews: [],
    activityLogs: [],
  };
}

let memoryFallbackState: StaticStoreState | null = null;
const activeStaticTokens = new Map<string, AdminSession>();

function readStore(): StaticStoreState {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StaticStoreState>;
        if (parsed && Array.isArray(parsed.menuItems) && Array.isArray(parsed.categories)) {
          const base = createInitialStoreState();
          return {
            ...base,
            ...parsed,
            settings: { ...base.settings, ...(parsed.settings || {}) },
            preferences: { ...base.preferences, ...(parsed.preferences || {}) },
          };
        }
      }
    } catch {
      // fall through to seed
    }
  }
  if (!memoryFallbackState) {
    memoryFallbackState = createInitialStoreState();
  }
  return memoryFallbackState;
}

function writeStore(state: StaticStoreState): void {
  memoryFallbackState = state;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota/private-browsing errors
    }
  }
}

export function resetNetlifyFallbackStoreForTests(): void {
  memoryFallbackState = createInitialStoreState();
  activeStaticTokens.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

function broadcastRealtime(msg: RealtimeServerMessage): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOCAL_REALTIME_EVENT, { detail: msg }));
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(REALTIME_CHANNEL_NAME);
      ch.postMessage(msg);
      ch.close();
    } catch {
      // ignore broadcast errors
    }
  }
}

function appendLog(
  state: StaticStoreState,
  action: string,
  targetType: string,
  targetId: string,
  details = ''
): void {
  state.activityLogs.unshift({
    id: createId('log'),
    admin_id: 'admin-local',
    admin_email: state.adminEmail,
    action,
    target_type: targetType,
    target_id: targetId,
    details,
    created_at: nowIso(),
  });
  if (state.activityLogs.length > 60) {
    state.activityLogs.length = 60;
  }
}

function requireStaticAdmin(token: string | null): AdminSession {
  if (!token) {
    throw new Error('Authentication required.');
  }
  const session = activeStaticTokens.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    activeStaticTokens.delete(token);
    throw new Error('Invalid or expired administrator session.');
  }
  return session;
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

function ensureCustomer(
  state: StaticStoreState,
  name: string,
  phone: string,
  email: string
): AdminCustomer {
  const norm = normalizePhoneDigits(phone);
  const existing = state.customers.find(
    (c) => normalizePhoneDigits(c.phone) === norm && norm.length >= 6
  );
  if (existing) {
    if (email && !existing.email) existing.email = email;
    return existing;
  }
  const created: AdminCustomer = {
    id: createId('cust'),
    name,
    phone,
    email,
    registeredAt: todayIso(),
    tier: 'Regular',
    notes: '',
  };
  state.customers.push(created);
  return created;
}

function getSlotRowsForDate(state: StaticStoreState, date: string) {
  return state.reservations
    .filter((r) => r.reservation_date === date && r.status !== 'cancelled' && r.status !== 'rejected')
    .map((r) => ({
      reservation_time: r.reservation_time,
      guest_count: r.guest_count,
      status: r.status,
    }));
}

export const netlifyFallbackApi = {
  getSettings(): RestaurantSettings {
    return readStore().settings;
  },

  getPublicConfig(): PublicSiteConfig {
    const p = readStore().preferences;
    return {
      taxPercent: p.taxPercent,
      onlineReservationsEnabled: p.onlineReservationsEnabled,
      conveyorAutoPlay: p.conveyorAutoPlay,
      currencySymbol: p.currencySymbol,
    };
  },

  getPublicMenu(categoryId?: string): { categories: MenuCategory[]; items: MenuItem[] } {
    const state = readStore();
    const activeCats = state.categories
      .filter((c) => c.is_active)
      .sort((a, b) => a.display_order - b.display_order);
    const activeCatIds = new Set(activeCats.map((c) => c.id));
    const catNameById = new Map(state.categories.map((c) => [c.id, c.name]));

    const publicItems = state.menuItems
      .filter((item) => activeCatIds.has(item.category_id))
      .map((item) => ({ ...item, category_name: catNameById.get(item.category_id) || item.category_name }))
      .sort((a, b) => a.display_order - b.display_order);

    return {
      categories: activeCats,
      items: categoryId ? publicItems.filter((i) => i.category_id === categoryId) : publicItems,
    };
  },

  getPublicGallery(): AdminGalleryItem[] {
    return readStore().gallery.filter((g) => g.isVisible);
  },

  getPublicReviews(): AdminReview[] {
    return readStore().reviews.filter((r) => r.status === 'Published');
  },

  submitReview(payload: {
    customer_name: string;
    rating: number;
    dish_or_visit: string;
    comment: string;
    website?: string;
  }): { review: AdminReview } {
    const parsed = publicReviewInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid review details.');
    }
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      throw new Error('Submission rejected.');
    }
    const state = readStore();
    const review: AdminReview = {
      id: createId('rev'),
      customerName: parsed.data.customer_name,
      rating: parsed.data.rating,
      dishOrVisit: parsed.data.dish_or_visit,
      comment: parsed.data.comment,
      createdAt: todayIso(),
      status: 'Pending',
      adminReply: '',
    };
    state.reviews.unshift(review);
    writeStore(state);
    return { review };
  },

  validateOfferCode(codeRaw: string, subtotal: number) {
    const parsed = offerValidateSchema.safeParse({ code: codeRaw, subtotal });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Please enter a valid promo code.');
    }
    const state = readStore();
    const today = todayIso();
    const offer = state.offers.find(
      (o) =>
        o.code.toUpperCase() === parsed.data.code &&
        o.isActive &&
        today >= o.startDate &&
        today <= o.endDate
    );
    if (!offer) {
      throw new Error('Promo code is invalid or expired.');
    }
    if (parsed.data.subtotal < offer.minOrder) {
      throw new Error(`Minimum order of ₹${offer.minOrder} required for ${offer.code}.`);
    }
    return {
      valid: true,
      code: offer.code,
      title: offer.title,
      discountPercent: offer.discountPercent,
      discountAmount: Math.round((parsed.data.subtotal * offer.discountPercent) / 100),
    };
  },

  submitPublicOrder(payload: {
    customer_name: string;
    phone: string;
    email?: string;
    dining_mode: DiningMode;
    table_or_address: string;
    payment_method: PaymentMethod;
    coupon_code?: string;
    items: Array<{ menu_item_id: string; quantity: number }>;
    website?: string;
  }): { order: AdminOrder } {
    const parsed = publicOrderInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid order details.');
    }
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      throw new Error('Submission rejected.');
    }
    const state = readStore();
    const order = createOrderInternal(state, {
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
      allowUnavailable: false,
    });
    writeStore(state);
    return { order };
  },

  getReservationAvailability(date: string): DateSlotAvailability {
    if (!isValidReservationDateString(date)) {
      throw new Error('Please select a valid date within the next 180 days.');
    }
    const state = readStore();
    return computeDateSlotAvailability(date, getSlotRowsForDate(state, date));
  },

  checkBookingStatus(code: string, phone: string): { booking: PublicBookingStatus } {
    const cleanCode = code.trim().toUpperCase();
    const cleanPhone = normalizePhoneDigits(phone);
    if (!cleanCode || cleanPhone.length < 4) {
      throw new Error(
        'Please enter your reference code and at least the last 4 digits of your phone number.'
      );
    }
    const state = readStore();
    const match = state.reservations.find((r) => {
      if (r.confirmation_code.toUpperCase() !== cleanCode) return false;
      const digits = normalizePhoneDigits(r.phone);
      return digits === cleanPhone || digits.endsWith(cleanPhone);
    });
    if (!match) {
      throw new Error('No matching reservation found for that reference code and phone number.');
    }
    return {
      booking: {
        confirmation_code: match.confirmation_code,
        status: match.status,
        reservation_date: match.reservation_date,
        reservation_time: match.reservation_time,
        guest_count: match.guest_count,
        watchToken: sha256HexSync(`watch:${match.confirmation_code}`).slice(0, 24),
      },
    };
  },

  submitReservation(payload: {
    customer_name: string;
    phone: string;
    email?: string;
    reservation_date: string;
    reservation_time: string;
    guest_count: number;
    special_requests?: string;
    website?: string;
  }) {
    const state = readStore();
    if (!state.preferences.onlineReservationsEnabled) {
      throw new Error(
        'Online table reservations are currently paused. Please call our concierge directly.'
      );
    }
    const parsed = reservationInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid reservation details.');
    }
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      throw new Error('Submission rejected.');
    }

    const availability = computeDateSlotAvailability(
      parsed.data.reservation_date,
      getSlotRowsForDate(state, parsed.data.reservation_date)
    );
    const slotInfo = availability.slots[parsed.data.reservation_time];
    const check = canAccommodateParty(slotInfo, parsed.data.guest_count);
    if (!check.ok) {
      throw new Error(
        check.reason || 'Selected seating time cannot accommodate this party size.'
      );
    }

    const code = `AH-${Math.floor(1000 + Math.random() * 9000)}`;
    const created: Reservation = {
      id: createId('res'),
      confirmation_code: code,
      customer_name: parsed.data.customer_name,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      reservation_date: parsed.data.reservation_date,
      reservation_time: parsed.data.reservation_time,
      guest_count: parsed.data.guest_count,
      special_requests: parsed.data.special_requests || null,
      status: 'pending',
      created_at: nowIso(),
    };

    state.reservations.unshift(created);
    ensureCustomer(state, created.customer_name, created.phone, created.email || '');
    writeStore(state);

    const updatedAvail = computeDateSlotAvailability(
      created.reservation_date,
      getSlotRowsForDate(state, created.reservation_date)
    );
    broadcastRealtime({ type: 'slot:availability', availability: updatedAvail });
    broadcastRealtime({ type: 'reservation:created', reservation: created });

    return {
      reservation: {
        id: created.id,
        confirmation_code: created.confirmation_code,
        status: created.status,
        reservation_date: created.reservation_date,
        reservation_time: created.reservation_time,
        guest_count: created.guest_count,
      },
      watchToken: sha256HexSync(`watch:${created.confirmation_code}`).slice(0, 24),
    };
  },

  // Auth
  getAuthStatus() {
    return {
      envConfigured: false,
      hasClaimedAdmin: true,
      hasRecoveryKey: false,
    };
  },

  deskLogin(name: string, password: string): AdminSession {
    const parsed = deskLoginSchema.safeParse({ name, password });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Name and Admin Desk password are required.');
    }
    const state = readStore();
    const normalizedName = parsed.data.name.toLowerCase().replace(/\s+/g, ' ').trim();
    if (
      normalizedName !== DEFAULT_DESK_NAME ||
      digestPassword(parsed.data.password) !== state.adminPasswordDigest
    ) {
      throw new Error('Invalid Name or Admin Desk Password. Please check your credentials.');
    }
    const token = createId('static-admin-token');
    const session: AdminSession = {
      token,
      expiresAt: Date.now() + 2 * 60 * 60 * 1000,
      admin: { id: 'admin-local', email: state.adminEmail, role: 'admin' },
    };
    activeStaticTokens.set(token, session);
    appendLog(state, 'AUTH_DESK_LOGIN_SUCCESS', 'profile', 'admin-local', parsed.data.name);
    writeStore(state);
    return session;
  },

  loginAdmin(email: string, password: string): AdminSession {
    const state = readStore();
    if (
      email.trim().toLowerCase() !== state.adminEmail.toLowerCase() ||
      digestPassword(password) !== state.adminPasswordDigest
    ) {
      throw new Error('Invalid administrator credentials.');
    }
    const token = createId('static-admin-token');
    const session: AdminSession = {
      token,
      expiresAt: Date.now() + 2 * 60 * 60 * 1000,
      admin: { id: 'admin-local', email: state.adminEmail, role: 'admin' },
    };
    activeStaticTokens.set(token, session);
    appendLog(state, 'AUTH_LOGIN_SUCCESS', 'profile', 'admin-local', state.adminEmail);
    writeStore(state);
    return session;
  },

  changeAdminPassword(token: string, currentPassword: string, newPassword: string) {
    requireStaticAdmin(token);
    const state = readStore();
    if (digestPassword(currentPassword) !== state.adminPasswordDigest) {
      throw new Error('Current password is incorrect.');
    }
    const pwCheck = adminPasswordSchema.safeParse(newPassword);
    if (!pwCheck.success) {
      throw new Error(pwCheck.error.issues[0]?.message || 'Invalid new password.');
    }
    state.adminPasswordDigest = digestPassword(pwCheck.data);
    appendLog(state, 'AUTH_PASSWORD_CHANGED', 'profile', 'admin-local', state.adminEmail);
    writeStore(state);
    return { ok: true };
  },

  checkSession(token: string) {
    const session = requireStaticAdmin(token);
    return { admin: session.admin, expiresAt: session.expiresAt };
  },

  logoutAdmin(token: string) {
    activeStaticTokens.delete(token);
    return { ok: true };
  },

  // Admin Overview
  getAdminOverview(token: string): AdminOverviewStats {
    requireStaticAdmin(token);
    const state = readStore();
    const res = state.reservations;
    const byDayMap = new Map<string, number>();
    for (const r of res) {
      byDayMap.set(r.reservation_date, (byDayMap.get(r.reservation_date) ?? 0) + 1);
    }
    const reservationsByDay = Array.from(byDayMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const catBreakdown = state.categories.map((c) => ({
      name: c.name,
      count: state.menuItems.filter((m) => m.category_id === c.id).length,
    }));

    return {
      totalReservations: res.length,
      pendingReservations: res.filter((r) => r.status === 'pending').length,
      confirmedReservations: res.filter((r) => r.status === 'confirmed').length,
      cancelledReservations: res.filter((r) => r.status === 'cancelled').length,
      rejectedReservations: res.filter((r) => r.status === 'rejected').length,
      totalMenuItems: state.menuItems.length,
      availableMenuItems: state.menuItems.filter((m) => m.is_available).length,
      featuredMenuItems: state.menuItems.filter((m) => m.is_featured).length,
      recentReservations: res.slice(0, 8),
      recentActivity: state.activityLogs.slice(0, 20),
      reservationsByDay,
      categoryBreakdown: catBreakdown,
    };
  },

  getAdminActivity(token: string): AdminActivityLog[] {
    requireStaticAdmin(token);
    return readStore().activityLogs;
  },

  // Orders
  getAdminOrders(token: string): AdminOrder[] {
    requireStaticAdmin(token);
    return readStore().orders;
  },

  createAdminOrder(
    token: string,
    payload: {
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      diningMode: DiningMode;
      tableOrAddress: string;
      paymentMethod: PaymentMethod;
      couponCode?: string;
      items: Array<{ menuItemId: string; quantity: number }>;
    }
  ): AdminOrder {
    requireStaticAdmin(token);
    const parsed = adminOrderCreateSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid order details.');
    }
    const state = readStore();
    const order = createOrderInternal(state, {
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
    appendLog(state, 'ORDER_CREATED', 'order', order.id, `#${order.orderCode} (${order.customerName})`);
    writeStore(state);
    return order;
  },

  updateAdminOrder(
    token: string,
    id: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus }
  ): AdminOrder {
    requireStaticAdmin(token);
    const parsed = adminOrderUpdateSchema.safeParse(patch);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid order update.');
    }
    const state = readStore();
    const order = state.orders.find((o) => o.id === id);
    if (!order) throw new Error('Order not found.');
    if (parsed.data.status) order.status = parsed.data.status;
    if (parsed.data.paymentStatus) order.paymentStatus = parsed.data.paymentStatus;
    order.updatedAt = nowIso();
    appendLog(state, 'ORDER_UPDATED', 'order', order.id, `#${order.orderCode}`);
    writeStore(state);
    return order;
  },

  deleteAdminOrder(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.orders.findIndex((o) => o.id === id);
    if (idx === -1) throw new Error('Order not found.');
    state.orders.splice(idx, 1);
    appendLog(state, 'ORDER_DELETED', 'order', id, id);
    writeStore(state);
    return { ok: true };
  },

  // Customers
  getAdminCustomers(token: string): AdminCustomer[] {
    requireStaticAdmin(token);
    const state = readStore();
    return state.customers.map((c) => ({
      ...c,
      reservationCount: state.reservations.filter(
        (r) => normalizePhoneDigits(r.phone) === normalizePhoneDigits(c.phone)
      ).length,
    }));
  },

  createAdminCustomer(
    token: string,
    payload: { name: string; phone: string; email: string; tier: CustomerTier; notes: string }
  ): AdminCustomer {
    requireStaticAdmin(token);
    const parsed = customerInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid customer details.');
    }
    const state = readStore();
    const created: AdminCustomer = {
      id: createId('cust'),
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || '',
      tier: parsed.data.tier,
      notes: parsed.data.notes || '',
      registeredAt: todayIso(),
    };
    state.customers.unshift(created);
    appendLog(state, 'CUSTOMER_CREATED', 'customer', created.id, created.name);
    writeStore(state);
    return created;
  },

  updateAdminCustomer(
    token: string,
    id: string,
    payload: { name: string; phone: string; email: string; tier: CustomerTier; notes: string }
  ): AdminCustomer {
    requireStaticAdmin(token);
    const parsed = customerInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid customer details.');
    }
    const state = readStore();
    const c = state.customers.find((item) => item.id === id);
    if (!c) throw new Error('Customer not found.');
    c.name = parsed.data.name;
    c.phone = parsed.data.phone;
    c.email = parsed.data.email || '';
    c.tier = parsed.data.tier;
    c.notes = parsed.data.notes || '';
    appendLog(state, 'CUSTOMER_UPDATED', 'customer', c.id, c.name);
    writeStore(state);
    return c;
  },

  deleteAdminCustomer(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.customers.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Customer not found.');
    state.customers.splice(idx, 1);
    appendLog(state, 'CUSTOMER_DELETED', 'customer', id, id);
    writeStore(state);
    return { ok: true };
  },

  // Offers
  getAdminOffers(token: string): AdminOffer[] {
    requireStaticAdmin(token);
    return readStore().offers;
  },

  createAdminOffer(token: string, payload: Omit<AdminOffer, 'id' | 'usageCount'>): AdminOffer {
    requireStaticAdmin(token);
    const parsed = offerInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid offer details.');
    }
    const state = readStore();
    if (state.offers.some((o) => o.code.toUpperCase() === parsed.data.code)) {
      throw new Error('An offer with this coupon code already exists.');
    }
    const created: AdminOffer = {
      id: createId('offer'),
      ...parsed.data,
      usageCount: 0,
    };
    state.offers.unshift(created);
    appendLog(state, 'OFFER_CREATED', 'offer', created.id, created.code);
    writeStore(state);
    return created;
  },

  updateAdminOffer(
    token: string,
    id: string,
    payload: Partial<Omit<AdminOffer, 'id' | 'usageCount'>>
  ): AdminOffer {
    requireStaticAdmin(token);
    const parsed = offerBaseSchema.partial().safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid offer update.');
    }
    const state = readStore();
    const existing = state.offers.find((o) => o.id === id);
    if (!existing) throw new Error('Offer not found.');
    Object.assign(existing, parsed.data);
    appendLog(state, 'OFFER_UPDATED', 'offer', id, existing.code);
    writeStore(state);
    return existing;
  },

  deleteAdminOffer(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.offers.findIndex((o) => o.id === id);
    if (idx === -1) throw new Error('Offer not found.');
    state.offers.splice(idx, 1);
    appendLog(state, 'OFFER_DELETED', 'offer', id, id);
    writeStore(state);
    return { ok: true };
  },

  // Gallery
  getAdminGallery(token: string): AdminGalleryItem[] {
    requireStaticAdmin(token);
    return readStore().gallery;
  },

  createAdminGalleryItem(
    token: string,
    payload: Omit<AdminGalleryItem, 'id' | 'addedAt'>
  ): AdminGalleryItem {
    requireStaticAdmin(token);
    const parsed = galleryItemInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid gallery item.');
    }
    const state = readStore();
    const created: AdminGalleryItem = {
      id: createId('gal'),
      ...parsed.data,
      addedAt: todayIso(),
    };
    state.gallery.unshift(created);
    appendLog(state, 'GALLERY_CREATED', 'gallery', created.id, created.title);
    writeStore(state);
    return created;
  },

  updateAdminGalleryItem(
    token: string,
    id: string,
    payload: Partial<Omit<AdminGalleryItem, 'id' | 'addedAt'>>
  ): AdminGalleryItem {
    requireStaticAdmin(token);
    const parsed = galleryItemInputSchema.partial().safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid gallery item.');
    }
    const state = readStore();
    const existing = state.gallery.find((g) => g.id === id);
    if (!existing) throw new Error('Gallery item not found.');
    Object.assign(existing, parsed.data);
    appendLog(state, 'GALLERY_UPDATED', 'gallery', id, existing.title);
    writeStore(state);
    return existing;
  },

  deleteAdminGalleryItem(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.gallery.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error('Gallery item not found.');
    state.gallery.splice(idx, 1);
    appendLog(state, 'GALLERY_DELETED', 'gallery', id, id);
    writeStore(state);
    return { ok: true };
  },

  // Reviews
  getAdminReviews(token: string): AdminReview[] {
    requireStaticAdmin(token);
    return readStore().reviews;
  },

  updateAdminReview(
    token: string,
    id: string,
    patch: { status?: ReviewStatus; adminReply?: string }
  ): AdminReview {
    requireStaticAdmin(token);
    const parsed = adminReviewUpdateSchema.safeParse(patch);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid review update.');
    }
    const state = readStore();
    const existing = state.reviews.find((r) => r.id === id);
    if (!existing) throw new Error('Review not found.');
    if (parsed.data.status !== undefined) existing.status = parsed.data.status;
    if (parsed.data.adminReply !== undefined) existing.adminReply = parsed.data.adminReply;
    appendLog(state, 'REVIEW_UPDATED', 'review', id, existing.customerName);
    writeStore(state);
    return existing;
  },

  deleteAdminReview(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.reviews.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Review not found.');
    state.reviews.splice(idx, 1);
    appendLog(state, 'REVIEW_DELETED', 'review', id, id);
    writeStore(state);
    return { ok: true };
  },

  // Preferences
  getAdminPreferences(token: string): AdminDeskPreferences {
    requireStaticAdmin(token);
    return readStore().preferences;
  },

  updateAdminPreferences(token: string, payload: AdminDeskPreferences): AdminDeskPreferences {
    requireStaticAdmin(token);
    const parsed = adminPreferencesSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid preferences.');
    }
    const state = readStore();
    state.preferences = parsed.data;
    appendLog(state, 'PREFERENCES_UPDATED', 'admin_preferences', 'default', parsed.data.adminDisplayName);
    writeStore(state);
    return state.preferences;
  },

  // Categories & Menu
  getAdminCategories(token: string): MenuCategory[] {
    requireStaticAdmin(token);
    return [...readStore().categories].sort((a, b) => a.display_order - b.display_order);
  },

  createCategory(
    token: string,
    payload: { name: string; display_order: number; is_active: boolean }
  ): MenuCategory {
    requireStaticAdmin(token);
    const parsed = menuCategoryInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid category.');
    }
    const state = readStore();
    if (state.categories.some((c) => c.name.toLowerCase() === parsed.data.name.toLowerCase())) {
      throw new Error('A category with this name already exists.');
    }
    const created: MenuCategory = { id: createId('cat'), ...parsed.data };
    state.categories.push(created);
    appendLog(state, 'CATEGORY_CREATED', 'menu_category', created.id, created.name);
    writeStore(state);
    return created;
  },

  updateCategory(
    token: string,
    id: string,
    payload: { name: string; display_order: number; is_active: boolean }
  ): MenuCategory {
    requireStaticAdmin(token);
    const parsed = menuCategoryInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid category.');
    }
    const state = readStore();
    const cat = state.categories.find((c) => c.id === id);
    if (!cat) throw new Error('Category not found.');
    Object.assign(cat, parsed.data);
    appendLog(state, 'CATEGORY_UPDATED', 'menu_category', id, cat.name);
    writeStore(state);
    return cat;
  },

  deleteCategory(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.categories.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Category not found.');
    state.categories.splice(idx, 1);
    state.menuItems = state.menuItems.filter((m) => m.category_id !== id);
    appendLog(state, 'CATEGORY_DELETED', 'menu_category', id, id);
    writeStore(state);
    return { ok: true };
  },

  getAdminMenu(token: string): MenuItem[] {
    requireStaticAdmin(token);
    const state = readStore();
    const catNameById = new Map(state.categories.map((c) => [c.id, c.name]));
    return state.menuItems
      .map((m) => ({ ...m, category_name: catNameById.get(m.category_id) || m.category_name }))
      .sort((a, b) => a.display_order - b.display_order);
  },

  createMenuItem(
    token: string,
    payload: Omit<MenuItem, 'id' | 'category_name' | 'created_at' | 'updated_at'>
  ): MenuItem {
    requireStaticAdmin(token);
    const parsed = menuItemInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid menu item.');
    }
    const state = readStore();
    const cat = state.categories.find((c) => c.id === parsed.data.category_id);
    if (!cat) throw new Error('Selected category does not exist.');
    const ts = nowIso();
    const created: MenuItem = {
      id: createId('dish'),
      ...parsed.data,
      category_name: cat.name,
      created_at: ts,
      updated_at: ts,
    };
    state.menuItems.push(created);
    appendLog(state, 'MENU_ITEM_CREATED', 'menu_item', created.id, created.name);
    writeStore(state);
    return created;
  },

  updateMenuItem(
    token: string,
    id: string,
    payload: Omit<MenuItem, 'id' | 'category_name' | 'created_at' | 'updated_at'>
  ): MenuItem {
    requireStaticAdmin(token);
    const parsed = menuItemInputSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid menu item.');
    }
    const state = readStore();
    const item = state.menuItems.find((m) => m.id === id);
    if (!item) throw new Error('Menu item not found.');
    const cat = state.categories.find((c) => c.id === parsed.data.category_id);
    if (!cat) throw new Error('Selected category does not exist.');
    Object.assign(item, parsed.data, { category_name: cat.name, updated_at: nowIso() });
    appendLog(state, 'MENU_ITEM_UPDATED', 'menu_item', id, item.name);
    writeStore(state);
    return item;
  },

  deleteMenuItem(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.menuItems.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error('Menu item not found.');
    state.menuItems.splice(idx, 1);
    appendLog(state, 'MENU_ITEM_DELETED', 'menu_item', id, id);
    writeStore(state);
    return { ok: true };
  },

  async uploadMenuImage(token: string, file: File): Promise<{ image_url: string }> {
    requireStaticAdmin(token);
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.type)) {
      throw new Error('Only JPEG, PNG, and WebP images are permitted.');
    }
    if (file.size > 1.5 * 1024 * 1024) {
      throw new Error('Static preview uploads must be 1.5 MB or smaller.');
    }
    const imageUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Unable to read selected image file.'));
      reader.readAsDataURL(file);
    });
    return { image_url: imageUrl };
  },

  // Reservations
  getAdminReservations(
    token: string,
    params: { search?: string; status?: string; date?: string; page: number; pageSize: number }
  ) {
    requireStaticAdmin(token);
    const state = readStore();
    const q = (params.search || '').trim().toLowerCase();
    const filtered = state.reservations.filter((r) => {
      if (params.status && params.status !== 'all' && r.status !== params.status) return false;
      if (params.date && r.reservation_date !== params.date) return false;
      if (q) {
        const hit =
          r.customer_name.toLowerCase().includes(q) ||
          r.confirmation_code.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    return {
      items: filtered.slice(start, start + params.pageSize),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  updateReservationStatus(token: string, id: string, status: ReservationStatus) {
    requireStaticAdmin(token);
    const parsed = reservationStatusUpdateSchema.safeParse({ status });
    if (!parsed.success) throw new Error('Invalid reservation status.');
    const state = readStore();
    const existing = state.reservations.find((r) => r.id === id);
    if (!existing) throw new Error('Reservation not found.');
    existing.status = parsed.data.status;
    appendLog(
      state,
      `RESERVATION_${parsed.data.status.toUpperCase()}`,
      'reservation',
      id,
      existing.confirmation_code
    );
    writeStore(state);

    const availability = computeDateSlotAvailability(
      existing.reservation_date,
      getSlotRowsForDate(state, existing.reservation_date)
    );
    broadcastRealtime({ type: 'slot:availability', availability });
    broadcastRealtime({
      type: 'booking:status',
      booking: {
        confirmation_code: existing.confirmation_code,
        status: existing.status,
        reservation_date: existing.reservation_date,
        reservation_time: existing.reservation_time,
        guest_count: existing.guest_count,
      },
    });
    broadcastRealtime({ type: 'reservation:updated', reservation: existing });
    return { id: existing.id, status: existing.status };
  },

  updateReservation(
    token: string,
    id: string,
    payload: {
      customer_name: string;
      phone: string;
      email: string | null;
      reservation_date: string;
      reservation_time: string;
      guest_count: number;
      special_requests: string | null;
      status: ReservationStatus;
    }
  ): Reservation {
    requireStaticAdmin(token);
    const parsed = reservationEditSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid reservation details.');
    }
    const state = readStore();
    const existing = state.reservations.find((r) => r.id === id);
    if (!existing) throw new Error('Reservation not found.');
    const prevDate = existing.reservation_date;
    Object.assign(existing, {
      customer_name: parsed.data.customer_name,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      reservation_date: parsed.data.reservation_date,
      reservation_time: parsed.data.reservation_time,
      guest_count: parsed.data.guest_count,
      special_requests: parsed.data.special_requests || null,
      status: parsed.data.status,
    });
    appendLog(state, 'RESERVATION_UPDATED', 'reservation', id, existing.confirmation_code);
    writeStore(state);

    for (const d of new Set([prevDate, existing.reservation_date])) {
      broadcastRealtime({
        type: 'slot:availability',
        availability: computeDateSlotAvailability(d, getSlotRowsForDate(state, d)),
      });
    }
    broadcastRealtime({
      type: 'booking:status',
      booking: {
        confirmation_code: existing.confirmation_code,
        status: existing.status,
        reservation_date: existing.reservation_date,
        reservation_time: existing.reservation_time,
        guest_count: existing.guest_count,
      },
    });
    broadcastRealtime({ type: 'reservation:updated', reservation: existing });
    return existing;
  },

  deleteReservation(token: string, id: string) {
    requireStaticAdmin(token);
    const state = readStore();
    const idx = state.reservations.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Reservation not found.');
    const [removed] = state.reservations.splice(idx, 1);
    appendLog(state, 'RESERVATION_DELETED', 'reservation', id, removed.confirmation_code);
    writeStore(state);

    broadcastRealtime({
      type: 'slot:availability',
      availability: computeDateSlotAvailability(
        removed.reservation_date,
        getSlotRowsForDate(state, removed.reservation_date)
      ),
    });
    broadcastRealtime({
      type: 'booking:deleted',
      confirmation_code: removed.confirmation_code,
    });
    broadcastRealtime({
      type: 'reservation:deleted',
      id: removed.id,
      confirmation_code: removed.confirmation_code,
      reservation_date: removed.reservation_date,
    });
    return { ok: true };
  },

  updateSettings(
    token: string,
    payload: Omit<RestaurantSettings, 'id' | 'latitude' | 'longitude' | 'updated_at'>
  ): RestaurantSettings {
    requireStaticAdmin(token);
    const parsed = restaurantSettingsUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid settings.');
    }
    const state = readStore();
    state.settings = {
      ...state.settings,
      ...parsed.data,
      updated_at: nowIso(),
    };
    appendLog(state, 'SETTINGS_UPDATED', 'restaurant_settings', 'default', parsed.data.restaurant_name);
    writeStore(state);
    return state.settings;
  },
};

function createOrderInternal(
  state: StaticStoreState,
  input: {
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    diningMode: DiningMode;
    tableOrAddress: string;
    paymentMethod: PaymentMethod;
    couponCode?: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    allowUnavailable: boolean;
  }
): AdminOrder {
  const lineItems: OrderLineItem[] = [];
  let subtotal = 0;

  for (const reqItem of input.items) {
    const dish = state.menuItems.find((m) => m.id === reqItem.menuItemId);
    if (!dish) {
      throw new Error('Selected menu dish was not found.');
    }
    if (!input.allowUnavailable && !dish.is_available) {
      throw new Error(`${dish.name} is currently unavailable.`);
    }
    lineItems.push({
      menuItemId: dish.id,
      name: dish.name,
      quantity: reqItem.quantity,
      unitPrice: dish.price,
    });
    subtotal += dish.price * reqItem.quantity;
  }

  let discountCode: string | null = null;
  let discount = 0;
  if (input.couponCode) {
    const today = todayIso();
    const offer = state.offers.find(
      (o) =>
        o.code.toUpperCase() === input.couponCode!.toUpperCase() &&
        o.isActive &&
        today >= o.startDate &&
        today <= o.endDate
    );
    if (!offer) throw new Error('Promo code is invalid or expired.');
    if (subtotal < offer.minOrder) {
      throw new Error(`Minimum order of ₹${offer.minOrder} required for ${offer.code}.`);
    }
    discountCode = offer.code;
    discount = Math.round((subtotal * offer.discountPercent) / 100);
    offer.usageCount += 1;
  }

  const taxableBase = Math.max(0, subtotal - discount);
  const tax = Math.round((taxableBase * state.preferences.taxPercent) / 100);
  const total = taxableBase + tax;
  const customer = ensureCustomer(
    state,
    input.customerName,
    input.customerPhone,
    input.customerEmail
  );

  const created: AdminOrder = {
    id: createId('ord'),
    orderCode: `AH-ORD-${Math.floor(1000 + Math.random() * 9000)}`,
    customerId: customer.id,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerEmail: input.customerEmail,
    diningMode: input.diningMode,
    tableOrAddress: input.tableOrAddress,
    items: lineItems,
    subtotal,
    discountCode,
    discount,
    tax,
    total,
    status: 'Pending',
    paymentStatus: 'Pending',
    paymentMethod: input.paymentMethod,
    createdAt: nowIso(),
  };

  state.orders.unshift(created);
  return created;
}
