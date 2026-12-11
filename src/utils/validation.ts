import { z } from 'zod';

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:']);

export function sanitizePlainText(input: string, maxLength = 500): string {
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isSafeHttpOrRelativeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => val === '' || isSafeHttpOrRelativeUrl(val), {
    message: 'URL must be a relative path or an http/https URL',
  });

export const reservationInputSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(80, 'Name must be 80 characters or fewer.')
    .transform((v) => sanitizePlainText(v, 80)),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Please enter a valid phone number.')
    .transform((v) => sanitizePlainText(v, 24)),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Please enter a valid email address.',
    }),
  reservation_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please select a valid reservation date (YYYY-MM-DD).')
    .refine((dateStr) => {
      const parsed = new Date(`${dateStr}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const maxFuture = new Date(today);
      maxFuture.setDate(maxFuture.getDate() + 180);
      return parsed >= today && parsed <= maxFuture;
    }, 'Reservation date must be between today and 180 days from now.'),
  reservation_time: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Please select a valid dining time (HH:MM).'),
  guest_count: z.coerce
    .number()
    .int()
    .min(1, 'At least 1 guest is required.')
    .max(20, 'For parties larger than 20, please contact us directly by phone.'),
  special_requests: z
    .string()
    .trim()
    .max(400, 'Special requests must be 400 characters or fewer.')
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? sanitizePlainText(v, 400) : '')),
  website: z.string().max(100).optional(), // Honeypot spam trap
});

export const menuCategoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters.')
    .max(60)
    .transform((v) => sanitizePlainText(v, 60)),
  display_order: z.coerce.number().int().min(0).max(999).default(0),
  is_active: z.boolean().default(true),
});

export const menuItemInputSchema = z.object({
  category_id: z.string().trim().min(1, 'Category is required.'),
  name: z
    .string()
    .trim()
    .min(2, 'Dish name must be at least 2 characters.')
    .max(90)
    .transform((v) => sanitizePlainText(v, 90)),
  description: z
    .string()
    .trim()
    .min(6, 'Description must be at least 6 characters.')
    .max(320)
    .transform((v) => sanitizePlainText(v, 320)),
  price: z.coerce.number().min(1, 'Price must be positive.').max(100000),
  image_url: safeUrlSchema.default(''),
  is_available: z.boolean().default(true),
  is_featured: z.boolean().default(false),
  is_non_veg: z.boolean().default(true),
  display_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const reservationStatusUpdateSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled']),
});

export const deskLoginSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Please enter your name.')
    .max(120, 'Name is too long.')
    .transform((v) => sanitizePlainText(v, 120)),
  password: z
    .string()
    .min(1, 'Please enter the Admin Desk password.')
    .max(128, 'Password is too long.'),
});

export const reservationEditSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, 'Guest name must be at least 2 characters.')
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Please enter a valid phone number.')
    .transform((v) => sanitizePlainText(v, 24)),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal(''))
    .nullable()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Please enter a valid email address.',
    }),
  reservation_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid date (YYYY-MM-DD).'),
  reservation_time: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Please enter a valid time (HH:MM).'),
  guest_count: z.coerce.number().int().min(1).max(20),
  special_requests: z
    .string()
    .trim()
    .max(400)
    .optional()
    .or(z.literal(''))
    .nullable()
    .transform((v) => (v ? sanitizePlainText(v, 400) : '')),
  status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled']),
});

export const restaurantSettingsUpdateSchema = z.object({
  restaurant_name: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  logo_url: safeUrlSchema.default(''),
  address: z
    .string()
    .trim()
    .min(5)
    .max(240)
    .transform((v) => sanitizePlainText(v, 240)),
  phone: z
    .string()
    .trim()
    .min(6)
    .max(30)
    .transform((v) => sanitizePlainText(v, 30)),
  whatsapp_number: z
    .string()
    .trim()
    .min(6)
    .max(30)
    .transform((v) => sanitizePlainText(v, 30)),
  email: z.string().trim().email().max(120),
  opening_hours: z
    .string()
    .trim()
    .min(4)
    .max(160)
    .transform((v) => sanitizePlainText(v, 160)),
  hero_heading: z
    .string()
    .trim()
    .min(4)
    .max(140)
    .transform((v) => sanitizePlainText(v, 140)),
  hero_description: z
    .string()
    .trim()
    .min(10)
    .max(360)
    .transform((v) => sanitizePlainText(v, 360)),
  about_story: z
    .string()
    .trim()
    .min(20)
    .max(2000)
    .transform((v) => sanitizePlainText(v, 2000)),
  social_links: z.object({
    instagram: safeUrlSchema.default(''),
    facebook: safeUrlSchema.default(''),
    whatsapp: safeUrlSchema.default(''),
  }),
});

export const adminPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(128, 'Password must be 128 characters or fewer.');

export const publicOrderInputSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Please enter a valid phone number.')
    .transform((v) => sanitizePlainText(v, 24)),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Please enter a valid email address.',
    }),
  dining_mode: z.enum(['Dine-In', 'Takeaway', 'Delivery']),
  table_or_address: z
    .string()
    .trim()
    .min(2, 'Please enter your table number, pickup time, or delivery address.')
    .max(200)
    .transform((v) => sanitizePlainText(v, 200)),
  payment_method: z.enum(['UPI', 'Card', 'Cash']).default('UPI'),
  coupon_code: z
    .string()
    .trim()
    .max(32)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? sanitizePlainText(v, 32).toUpperCase() : '')),
  items: z
    .array(
      z.object({
        menu_item_id: z.string().trim().min(1, 'Dish selection is required.'),
        quantity: z.coerce.number().int().min(1).max(20),
      })
    )
    .min(1, 'Please add at least one dish to your order.')
    .max(15),
  website: z.string().max(100).optional(),
});

export const offerValidateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Please enter a promo code.')
    .max(32)
    .transform((v) => sanitizePlainText(v, 32).toUpperCase()),
  subtotal: z.coerce.number().min(0).max(1000000),
});

export const adminOrderCreateSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'Customer name must be at least 2 characters.')
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Please enter a valid phone number.')
    .transform((v) => sanitizePlainText(v, 24)),
  customerEmail: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Please enter a valid email address.',
    }),
  diningMode: z.enum(['Dine-In', 'Takeaway', 'Delivery']),
  tableOrAddress: z
    .string()
    .trim()
    .min(2, 'Table or address is required.')
    .max(200)
    .transform((v) => sanitizePlainText(v, 200)),
  paymentMethod: z.enum(['UPI', 'Card', 'Cash']).default('UPI'),
  couponCode: z
    .string()
    .trim()
    .max(32)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? sanitizePlainText(v, 32).toUpperCase() : '')),
  items: z
    .array(
      z.object({
        menuItemId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(20),
      })
    )
    .min(1, 'Please select at least one dish.')
    .max(15),
});

export const adminOrderUpdateSchema = z
  .object({
    status: z.enum(['Pending', 'Confirmed', 'Preparing', 'Completed', 'Cancelled']).optional(),
    paymentStatus: z.enum(['Paid', 'Pending', 'Refunded']).optional(),
  })
  .refine((v) => v.status !== undefined || v.paymentStatus !== undefined, {
    message: 'Nothing to update.',
  });

export const customerInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Customer name must be at least 2 characters.')
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Please enter a valid phone number.')
    .transform((v) => sanitizePlainText(v, 24)),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Please enter a valid email address.',
    }),
  tier: z.enum(['Regular', 'Gold', 'Royal']).default('Regular'),
  notes: z
    .string()
    .trim()
    .max(400)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? sanitizePlainText(v, 400) : '')),
});

export const offerBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Offer title must be at least 2 characters.')
    .max(90)
    .transform((v) => sanitizePlainText(v, 90)),
  code: z
    .string()
    .trim()
    .min(2, 'Coupon code must be at least 2 characters.')
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/, 'Coupon code may only contain letters, numbers, hyphens, and underscores.')
    .transform((v) => v.toUpperCase()),
  description: z
    .string()
    .trim()
    .min(4, 'Description must be at least 4 characters.')
    .max(260)
    .transform((v) => sanitizePlainText(v, 260)),
  discountPercent: z.coerce.number().int().min(1).max(90),
  minOrder: z.coerce.number().min(0).max(100000),
  startDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date.'),
  endDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date.'),
  isActive: z.boolean().default(true),
});

export const offerInputSchema = offerBaseSchema.refine((v) => v.endDate >= v.startDate, {
  message: 'End date must be on or after start date.',
});

export const galleryItemInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters.')
    .max(90)
    .transform((v) => sanitizePlainText(v, 90)),
  caption: z
    .string()
    .trim()
    .min(4, 'Caption must be at least 4 characters.')
    .max(260)
    .transform((v) => sanitizePlainText(v, 260)),
  category: z.enum(['Signature Dishes', 'Dining Room', 'Kitchen Craft']),
  imageUrl: safeUrlSchema.refine((v) => v.length > 0, {
    message: 'Image URL or upload is required.',
  }),
  isVisible: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
});

export const publicReviewInputSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  rating: z.coerce.number().int().min(1).max(5),
  dish_or_visit: z
    .string()
    .trim()
    .min(2, 'Please mention the dish or occasion.')
    .max(90)
    .transform((v) => sanitizePlainText(v, 90)),
  comment: z
    .string()
    .trim()
    .min(8, 'Please write a short review (at least 8 characters).')
    .max(600)
    .transform((v) => sanitizePlainText(v, 600)),
  website: z.string().max(100).optional(),
});

export const adminReviewUpdateSchema = z.object({
  status: z.enum(['Published', 'Pending', 'Hidden']).optional(),
  adminReply: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v !== undefined ? sanitizePlainText(v, 500) : undefined)),
});

export const adminPreferencesSchema = z.object({
  adminDisplayName: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  adminRoleTitle: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .transform((v) => sanitizePlainText(v, 80)),
  notifyNewOrders: z.boolean(),
  notifyNewReservations: z.boolean(),
  notifyDailyDigest: z.boolean(),
  notifyReviews: z.boolean(),
  taxPercent: z.coerce.number().min(0).max(28),
  onlineReservationsEnabled: z.boolean(),
  conveyorAutoPlay: z.boolean(),
  currencySymbol: z
    .string()
    .trim()
    .min(1)
    .max(4)
    .transform((v) => sanitizePlainText(v, 4)),
});

