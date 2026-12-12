import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  AdminActivityLog,
  AdminCustomer,
  AdminDeskPreferences,
  AdminGalleryItem,
  AdminOffer,
  AdminOrder,
  AdminOverviewStats,
  AdminReview,
  CustomerTier,
  DateSlotAvailability,
  DiningMode,
  GalleryCategory,
  MenuCategory,
  MenuItem,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PublicBookingStatus,
  PublicSiteConfig,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  ReviewStatus,
} from '../types/restaurant.ts';
import {
  canAccommodateParty,
  computeDateSlotAvailability,
} from '../utils/reservationAvailability.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'restaurant.sqlite');

declare global {
  var _noorMahalDb: DatabaseSync | undefined;
}

function createConnection(): DatabaseSync {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA temp_store = MEMORY;');
  db.exec('PRAGMA cache_size = -16000;');
  db.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(db);
  seedDatabaseIfEmpty(db);
  return db;
}

export function getDb(): DatabaseSync {
  if (!global._noorMahalDb) {
    global._noorMahalDb = createConnection();
  }
  return global._noorMahalDb;
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('admin', 'customer')),
      password_hash TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS menu_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL CHECK (price > 0),
      image_url TEXT NOT NULL DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_non_veg INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      confirmation_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      reservation_date TEXT NOT NULL,
      reservation_time TEXT NOT NULL,
      guest_count INTEGER NOT NULL CHECK (guest_count BETWEEN 1 AND 20),
      special_requests TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS restaurant_settings (
      id TEXT PRIMARY KEY,
      restaurant_name TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      email TEXT NOT NULL,
      opening_hours TEXT NOT NULL,
      hero_heading TEXT NOT NULL,
      hero_description TEXT NOT NULL,
      about_story TEXT NOT NULL,
      latitude REAL NOT NULL DEFAULT 27.595,
      longitude REAL NOT NULL DEFAULT 78.051,
      social_links TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      normalized_phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      tier TEXT NOT NULL DEFAULT 'Regular' CHECK (tier IN ('Regular', 'Gold', 'Royal')),
      notes TEXT NOT NULL DEFAULT '',
      registered_at TEXT NOT NULL DEFAULT (date('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_code TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      dining_mode TEXT NOT NULL CHECK (dining_mode IN ('Dine-In', 'Takeaway', 'Delivery')),
      table_or_address TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL CHECK (subtotal >= 0),
      discount_code TEXT,
      discount_amount REAL NOT NULL DEFAULT 0,
      tax_amount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL CHECK (total >= 0),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Preparing', 'Completed', 'Cancelled')),
      payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Paid', 'Pending', 'Refunded')),
      payment_method TEXT NOT NULL DEFAULT 'UPI' CHECK (payment_method IN ('UPI', 'Card', 'Cash')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS offers (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
      min_order REAL NOT NULL DEFAULT 0,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      usage_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Signature Dishes', 'Dining Room', 'Kitchen Craft')),
      image_url TEXT NOT NULL,
      is_visible INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      added_at TEXT NOT NULL DEFAULT (date('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      dish_or_visit TEXT NOT NULL,
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Published', 'Pending', 'Hidden')),
      admin_reply TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (date('now')),
      created_ts TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_preferences (
      id TEXT PRIMARY KEY,
      admin_display_name TEXT NOT NULL,
      admin_role_title TEXT NOT NULL,
      notify_new_orders INTEGER NOT NULL DEFAULT 1,
      notify_new_reservations INTEGER NOT NULL DEFAULT 1,
      notify_daily_digest INTEGER NOT NULL DEFAULT 1,
      notify_reviews INTEGER NOT NULL DEFAULT 0,
      tax_percent REAL NOT NULL DEFAULT 5,
      online_reservations_enabled INTEGER NOT NULL DEFAULT 1,
      conveyor_auto_play INTEGER NOT NULL DEFAULT 1,
      currency_symbol TEXT NOT NULL DEFAULT '₹',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);
    CREATE INDEX IF NOT EXISTS idx_reservations_date_status ON reservations(reservation_date, status);
    CREATE INDEX IF NOT EXISTS idx_activity_created ON admin_activity_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(normalized_phone);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_offers_code ON offers(code);
    CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status, created_ts DESC);
  `);
}

function seedDatabaseIfEmpty(db: DatabaseSync) {
  const existingSettings = db.prepare('SELECT id FROM restaurant_settings LIMIT 1').get();
  if (!existingSettings) {
    db.prepare(
      `INSERT INTO restaurant_settings (
        id, restaurant_name, logo_url, address, phone, whatsapp_number, email,
        opening_hours, hero_heading, hero_description, about_story,
        latitude, longitude, social_links
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'default',
      'Alauddin Hotel',
      '',
      'SH 33, Nagla Emliya, Hathras-204101, Uttar Pradesh',
      '+91 11 4892 7100',
      '+91 98110 48927',
      'concierge@alauddinhotel.in',
      'Tuesday – Sunday · 12:30 PM – 3:30 PM & 6:30 PM – 11:30 PM (Closed Mondays)',
      'Saffron, Smoke & Slow-Cooked Dum.',
      'Born in the royal culinary tradition of Shahjahanabad, Alauddin Hotel pairs 24-hour saffron marinades, aged basmati, and sealed copper handi cookery in an intimate candlelit dining room.',
      'For three generations, the ustads of Alauddin Hotel have guarded a patient culinary discipline: never rush the embers, never grind a spice before dawn, and never break the wheat-dough seal of a dum handi before it reaches the guest’s table. Every grain of aged Dehraduni basmati is steeped in Pampore saffron milk, layered with hand-trimmed cuts marinated overnight in hung curd and stone-ground garam masala, and slow-finished over dying charcoal until steam perfumes the entire room.',
      27.595,
      78.051,
      JSON.stringify({
        instagram: 'https://instagram.com',
        facebook: 'https://facebook.com',
        whatsapp: 'https://wa.me/919811048927',
      })
    );
  } else {
    db.prepare(
      `UPDATE restaurant_settings
       SET restaurant_name = ?,
           address = ?,
           email = ?,
           hero_description = ?,
           about_story = ?,
           latitude = ?,
           longitude = ?,
           updated_at = datetime('now')
       WHERE restaurant_name = 'Noor Mahal'`
    ).run(
      'Alauddin Hotel',
      'SH 33, Nagla Emliya, Hathras-204101, Uttar Pradesh',
      'concierge@alauddinhotel.in',
      'Born in the royal culinary tradition of Shahjahanabad, Alauddin Hotel pairs 24-hour saffron marinades, aged basmati, and sealed copper handi cookery in an intimate candlelit dining room.',
      'For three generations, the ustads of Alauddin Hotel have guarded a patient culinary discipline: never rush the embers, never grind a spice before dawn, and never break the wheat-dough seal of a dum handi before it reaches the guest’s table. Every grain of aged Dehraduni basmati is steeped in Pampore saffron milk, layered with hand-trimmed cuts marinated overnight in hung curd and stone-ground garam masala, and slow-finished over dying charcoal until steam perfumes the entire room.',
      27.595,
      78.051
    );
  }

  const catCountRow = db.prepare('SELECT COUNT(*) as cnt FROM menu_categories').get() as {
    cnt: number;
  };

  if (catCountRow.cnt === 0) {
    const categories = [
      { id: 'cat-chicken-biryani', name: 'Chicken Biryani', order: 1 },
      { id: 'cat-chicken-korma', name: 'Chicken Korma', order: 2 },
      { id: 'cat-chicken-tikka', name: 'Chicken Tikka', order: 3 },
      { id: 'cat-chicken-changezi', name: 'Chicken Changezi', order: 4 },
    ];

    const insertCat = db.prepare(
      'INSERT INTO menu_categories (id, name, display_order, is_active) VALUES (?, ?, ?, 1)'
    );
    for (const c of categories) {
      insertCat.run(c.id, c.name, c.order);
    }

    const items = [
      {
        id: 'dish-chicken-biryani',
        category_id: 'cat-chicken-biryani',
        name: 'Chicken Biryani',
        description:
          'Aged Dehraduni basmati layered with 24-hour saffron-yogurt marinated chicken, crisp birista shallots, mint, green chillies, and kewra steam-sealed in clay.',
        price: 890,
        image_url: '/assets/aistudio/image_d676ed30.webp',
        is_available: 1,
        is_featured: 1,
        is_non_veg: 1,
        display_order: 1,
      },
      {
        id: 'dish-chicken-korma',
        category_id: 'cat-chicken-korma',
        name: 'Chicken Korma',
        description:
          'Velvety blanched almond, cashew, and fried-onion gravy slow-simmered with succulent chicken, nutmeg, green cardamom, and fresh coriander.',
        price: 820,
        image_url: '/assets/aistudio/image_10b450ca.webp',
        is_available: 1,
        is_featured: 1,
        is_non_veg: 1,
        display_order: 2,
      },
      {
        id: 'dish-chicken-tikka',
        category_id: 'cat-chicken-tikka',
        name: 'Chicken Tikka',
        description:
          'Charcoal-blistered chicken skewers marinated in Kashmiri red chilli, strained yogurt, roasted cumin, and charred capsicum, finished with fresh lime.',
        price: 760,
        image_url: '/assets/aistudio/image_a6c50878.webp',
        is_available: 1,
        is_featured: 1,
        is_non_veg: 1,
        display_order: 3,
      },
      {
        id: 'dish-chicken-changezi',
        category_id: 'cat-chicken-changezi',
        name: 'Chicken Changezi',
        description:
          'Old Delhi Mughlai classic of tender roasted chicken simmered in rich spiced tomato-cashew gravy, finished with fresh cream and aromatic kasuri methi.',
        price: 840,
        image_url: '/assets/aistudio/image_550c91d2.webp',
        is_available: 1,
        is_featured: 1,
        is_non_veg: 1,
        display_order: 4,
      },
    ];

    const insertItem = db.prepare(
      `INSERT INTO menu_items (
        id, category_id, name, description, price, image_url,
        is_available, is_featured, is_non_veg, display_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of items) {
      insertItem.run(
        item.id,
        item.category_id,
        item.name,
        item.description,
        item.price,
        item.image_url,
        item.is_available,
        item.is_featured,
        item.is_non_veg,
        item.display_order
      );
    }
  } else {
    db.exec(`
      UPDATE menu_items SET image_url = '/assets/aistudio/image_d676ed30.webp' WHERE image_url = '/assets/aistudio/image_d676ed30.png';
      UPDATE menu_items SET image_url = '/assets/aistudio/image_10b450ca.webp' WHERE image_url = '/assets/aistudio/image_10b450ca.png';
      UPDATE menu_items SET image_url = '/assets/aistudio/image_a6c50878.webp' WHERE image_url = '/assets/aistudio/image_a6c50878.png';
      UPDATE menu_items SET image_url = '/assets/aistudio/image_550c91d2.webp' WHERE image_url = '/assets/aistudio/image_550c91d2.png';
    `);
  }

  // Purge previously seeded dummy reservations so only authentic bookings exist
  db.prepare(
    "DELETE FROM reservations WHERE confirmation_code IN ('NM-4821', 'NM-4822', 'NM-4823', 'NM-4824', 'NM-4825')"
  ).run();

  const existingPrefs = db.prepare("SELECT id FROM admin_preferences WHERE id = 'default'").get();
  if (!existingPrefs) {
    db.prepare(
      `INSERT INTO admin_preferences (
        id, admin_display_name, admin_role_title, notify_new_orders,
        notify_new_reservations, notify_daily_digest, notify_reviews,
        tax_percent, online_reservations_enabled, conveyor_auto_play, currency_symbol
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'default',
      'Alauddin Hotel Management',
      'General Manager · Admin Desk',
      1,
      1,
      1,
      0,
      5,
      1,
      1,
      '₹'
    );
  }

  const existingAdmin = db
    .prepare("SELECT id FROM profiles WHERE role = 'admin' LIMIT 1")
    .get();
  if (!existingAdmin) {
    const defaultAdminHash =
      'ed78c87ea7e32610737eb50d21fb6f4d:8f48bd853f630b0c2177278ea02d46e31c224990206974dd21ce0c6c722e10bd4cc638b13ddb70c08ba024773bba19cc0fae1beaa45b887584958d24a62dff56';
    db.prepare(
      "INSERT INTO profiles (id, email, role, password_hash) VALUES (?, ?, 'admin', ?)"
    ).run(crypto.randomUUID(), 'admin@alauddinhotel.in', defaultAdminHash);
  }
}

export function getAdminProfile() {
  const db = getDb();
  return db
    .prepare("SELECT id, email, role, password_hash, created_at FROM profiles WHERE role = 'admin' LIMIT 1")
    .get() as
    | { id: string; email: string; role: 'admin'; password_hash: string | null; created_at: string }
    | undefined;
}

export function upsertAdminProfile(email: string, passwordHash: string | null) {
  const db = getDb();
  const existing = getAdminProfile();
  if (existing) {
    db.prepare('UPDATE profiles SET email = ?, password_hash = ? WHERE id = ?').run(
      email,
      passwordHash,
      existing.id
    );
    return { ...existing, email, password_hash: passwordHash };
  }
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  db.prepare(
    "INSERT INTO profiles (id, email, role, password_hash) VALUES (?, ?, 'admin', ?)"
  ).run(id, email, passwordHash);
  return { id, email, role: 'admin' as const, password_hash: passwordHash, created_at };
}

export function logAdminActivity(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string,
  details = ''
) {
  const db = getDb();
  db.prepare(
    'INSERT INTO admin_activity_logs (id, admin_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(crypto.randomUUID(), adminId, action, targetType, targetId, details);
}

export function getPublicCategories(): MenuCategory[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, name, display_order, is_active FROM menu_categories WHERE is_active = 1 ORDER BY display_order ASC, name ASC')
    .all() as Array<{ id: string; name: string; display_order: number; is_active: number }>;
  return rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }));
}

export function getAllCategories(): MenuCategory[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, name, display_order, is_active FROM menu_categories ORDER BY display_order ASC, name ASC')
    .all() as Array<{ id: string; name: string; display_order: number; is_active: number }>;
  return rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }));
}

export function getMenuItems(includeUnavailable: boolean): MenuItem[] {
  const db = getDb();
  const sql = includeUnavailable
    ? `SELECT m.*, c.name AS category_name
       FROM menu_items m
       JOIN menu_categories c ON c.id = m.category_id
       ORDER BY m.display_order ASC, m.name ASC`
    : `SELECT m.*, c.name AS category_name
       FROM menu_items m
       JOIN menu_categories c ON c.id = m.category_id
       WHERE c.is_active = 1
       ORDER BY m.display_order ASC, m.name ASC`;

  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    category_id: String(r.category_id),
    category_name: String(r.category_name ?? ''),
    name: String(r.name),
    description: String(r.description),
    price: Number(r.price),
    image_url: String(r.image_url ?? ''),
    is_available: Boolean(r.is_available),
    is_featured: Boolean(r.is_featured),
    is_non_veg: Boolean(r.is_non_veg),
    display_order: Number(r.display_order),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
}

export function getRestaurantSettings(): RestaurantSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM restaurant_settings LIMIT 1').get() as Record<
    string,
    unknown
  >;
  let parsedSocial = { instagram: '', facebook: '', whatsapp: '' };
  try {
    parsedSocial = { ...parsedSocial, ...JSON.parse(String(row.social_links || '{}')) };
  } catch {
    // ignore malformed json
  }
  return {
    id: String(row.id),
    restaurant_name: String(row.restaurant_name),
    logo_url: String(row.logo_url ?? ''),
    address: String(row.address),
    phone: String(row.phone),
    whatsapp_number: String(row.whatsapp_number),
    email: String(row.email),
    opening_hours: String(row.opening_hours),
    hero_heading: String(row.hero_heading),
    hero_description: String(row.hero_description),
    about_story: String(row.about_story),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    social_links: parsedSocial,
    updated_at: String(row.updated_at),
  };
}

export class ReservationConflictError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 409) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function getSlotAvailabilityForDate(date: string): DateSlotAvailability {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT reservation_time, guest_count, status
       FROM reservations
       WHERE reservation_date = ? AND status IN ('pending', 'confirmed')`
    )
    .all(date) as Array<{
    reservation_time: string;
    guest_count: number;
    status: ReservationStatus;
  }>;
  return computeDateSlotAvailability(date, rows);
}

function mapReservationRow(r: Record<string, unknown>): Reservation {
  return {
    id: String(r.id),
    confirmation_code: String(r.confirmation_code),
    customer_name: String(r.customer_name),
    phone: String(r.phone),
    email: r.email ? String(r.email) : null,
    reservation_date: String(r.reservation_date),
    reservation_time: String(r.reservation_time),
    guest_count: Number(r.guest_count),
    special_requests: r.special_requests ? String(r.special_requests) : null,
    status: String(r.status) as ReservationStatus,
    created_at: String(r.created_at),
  };
}

export function getReservationById(id: string): Reservation | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM reservations WHERE id = ? LIMIT 1').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapReservationRow(row) : null;
}

export function getPublicBookingStatusByCode(confirmationCode: string): PublicBookingStatus | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT confirmation_code, status, reservation_date, reservation_time, guest_count
       FROM reservations
       WHERE UPPER(confirmation_code) = UPPER(?)
       LIMIT 1`
    )
    .get(confirmationCode.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    confirmation_code: String(row.confirmation_code),
    status: String(row.status) as ReservationStatus,
    reservation_date: String(row.reservation_date),
    reservation_time: String(row.reservation_time),
    guest_count: Number(row.guest_count),
  };
}

export function verifyPublicBookingLookup(
  confirmationCode: string,
  phone: string
): PublicBookingStatus | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT confirmation_code, phone, status, reservation_date, reservation_time, guest_count
       FROM reservations
       WHERE UPPER(confirmation_code) = UPPER(?)
       LIMIT 1`
    )
    .get(confirmationCode.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;

  const providedDigits = phone.replace(/\D/g, '');
  const storedDigits = String(row.phone || '').replace(/\D/g, '');
  if (!providedDigits || providedDigits.length < 4 || !storedDigits.endsWith(providedDigits.slice(-4))) {
    return null;
  }

  return {
    confirmation_code: String(row.confirmation_code),
    status: String(row.status) as ReservationStatus,
    reservation_date: String(row.reservation_date),
    reservation_time: String(row.reservation_time),
    guest_count: Number(row.guest_count),
  };
}

export function createReservation(input: {
  customer_name: string;
  phone: string;
  email: string | null;
  reservation_date: string;
  reservation_time: string;
  guest_count: number;
  special_requests: string | null;
}): Reservation {
  const db = getDb();
  const id = crypto.randomUUID();
  let inserted: Reservation | null = null;

  db.exec('BEGIN IMMEDIATE');
  try {
    const slotRows = db
      .prepare(
        `SELECT reservation_time, guest_count, status
         FROM reservations
         WHERE reservation_date = ? AND reservation_time = ? AND status IN ('pending', 'confirmed')`
      )
      .all(input.reservation_date, input.reservation_time) as Array<{
      reservation_time: string;
      guest_count: number;
      status: ReservationStatus;
    }>;

    const dateAvailability = computeDateSlotAvailability(input.reservation_date, slotRows);
    const check = canAccommodateParty(
      dateAvailability.slots[input.reservation_time],
      input.guest_count
    );
    if (!check.ok) {
      throw new ReservationConflictError(
        check.reason || 'Selected time slot does not have enough seats available.',
        409
      );
    }

    let confirmationCode = '';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = `AH-${crypto.randomInt(1000, 9999)}`;
      const exists = db
        .prepare('SELECT id FROM reservations WHERE confirmation_code = ? LIMIT 1')
        .get(candidate);
      if (!exists) {
        confirmationCode = candidate;
        break;
      }
    }
    if (!confirmationCode) {
      confirmationCode = `AH-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    }

    db.prepare(
      `INSERT INTO reservations (
        id, confirmation_code, customer_name, phone, email,
        reservation_date, reservation_time, guest_count, special_requests, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    ).run(
      id,
      confirmationCode,
      input.customer_name,
      input.phone,
      input.email,
      input.reservation_date,
      input.reservation_time,
      input.guest_count,
      input.special_requests
    );

    findOrCreateCustomer({
      name: input.customer_name,
      phone: input.phone,
      email: input.email || '',
      notes: input.special_requests ? `Reservation note: ${input.special_requests}` : '',
    });

    const row = db.prepare('SELECT * FROM reservations WHERE id = ? LIMIT 1').get(id) as Record<
      string,
      unknown
    >;
    inserted = mapReservationRow(row);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors if already closed
    }
    throw err;
  }

  return inserted;
}

export function listReservationsAdmin(filters: {
  search?: string;
  status?: string;
  date?: string;
  page: number;
  pageSize: number;
}): { items: Reservation[]; total: number } {
  const db = getDb();
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.status && filters.status !== 'all') {
    clauses.push('status = ?');
    params.push(filters.status);
  }
  if (filters.date) {
    clauses.push('reservation_date = ?');
    params.push(filters.date);
  }
  if (filters.search) {
    clauses.push(
      '(LOWER(customer_name) LIKE ? OR LOWER(confirmation_code) LIKE ? OR phone LIKE ? OR LOWER(COALESCE(email, \'\')) LIKE ?)'
    );
    const term = `%${filters.search.toLowerCase()}%`;
    params.push(term, term, `%${filters.search}%`, term);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM reservations ${where}`)
    .get(...params) as { cnt: number };

  const offset = (filters.page - 1) * filters.pageSize;
  const rows = db
    .prepare(
      `SELECT * FROM reservations ${where}
       ORDER BY reservation_date DESC, reservation_time DESC, created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, filters.pageSize, offset) as Array<Record<string, unknown>>;

  return {
    total: countRow.cnt,
    items: rows.map((r) => ({
      id: String(r.id),
      confirmation_code: String(r.confirmation_code),
      customer_name: String(r.customer_name),
      phone: String(r.phone),
      email: r.email ? String(r.email) : null,
      reservation_date: String(r.reservation_date),
      reservation_time: String(r.reservation_time),
      guest_count: Number(r.guest_count),
      special_requests: r.special_requests ? String(r.special_requests) : null,
      status: String(r.status) as ReservationStatus,
      created_at: String(r.created_at),
    })),
  };
}

export function getAdminOverviewStats(): AdminOverviewStats {
  const db = getDb();
  const resStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
       FROM reservations`
    )
    .get() as Record<string, number>;

  const menuStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END) AS available,
         SUM(CASE WHEN is_featured = 1 THEN 1 ELSE 0 END) AS featured
       FROM menu_items`
    )
    .get() as Record<string, number>;

  const recentReservations = listReservationsAdmin({ page: 1, pageSize: 5 }).items;

  const activityRows = db
    .prepare(
      `SELECT l.*, p.email AS admin_email
       FROM admin_activity_logs l
       LEFT JOIN profiles p ON p.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT 8`
    )
    .all() as Array<Record<string, unknown>>;

  const recentActivity: AdminActivityLog[] = activityRows.map((a) => ({
    id: String(a.id),
    admin_id: String(a.admin_id),
    admin_email: a.admin_email ? String(a.admin_email) : 'admin',
    action: String(a.action),
    target_type: String(a.target_type),
    target_id: String(a.target_id),
    details: String(a.details ?? ''),
    created_at: String(a.created_at),
  }));

  const byDayRows = db
    .prepare(
      `SELECT reservation_date AS date, COUNT(*) AS count
       FROM reservations
       GROUP BY reservation_date
       ORDER BY reservation_date ASC
       LIMIT 10`
    )
    .all() as Array<{ date: string; count: number }>;

  const categoryRows = db
    .prepare(
      `SELECT c.name AS name, COUNT(m.id) AS count
       FROM menu_categories c
       LEFT JOIN menu_items m ON m.category_id = c.id
       GROUP BY c.id, c.name
       ORDER BY c.display_order ASC`
    )
    .all() as Array<{ name: string; count: number }>;

  return {
    totalReservations: Number(resStats.total ?? 0),
    pendingReservations: Number(resStats.pending ?? 0),
    confirmedReservations: Number(resStats.confirmed ?? 0),
    cancelledReservations: Number(resStats.cancelled ?? 0),
    rejectedReservations: Number(resStats.rejected ?? 0),
    totalMenuItems: Number(menuStats.total ?? 0),
    availableMenuItems: Number(menuStats.available ?? 0),
    featuredMenuItems: Number(menuStats.featured ?? 0),
    recentReservations,
    recentActivity,
    reservationsByDay: byDayRows,
    categoryBreakdown: categoryRows,
  };
}

export class OrderValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits || phone.trim();
}

export function getAdminPreferences(): AdminDeskPreferences {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM admin_preferences WHERE id = 'default' LIMIT 1")
    .get() as Record<string, unknown> | undefined;
  if (!row) {
    return {
      adminDisplayName: 'Alauddin Hotel Management',
      adminRoleTitle: 'General Manager · Admin Desk',
      notifyNewOrders: true,
      notifyNewReservations: true,
      notifyDailyDigest: true,
      notifyReviews: false,
      taxPercent: 5,
      onlineReservationsEnabled: true,
      conveyorAutoPlay: true,
      currencySymbol: '₹',
    };
  }
  return {
    adminDisplayName: String(row.admin_display_name),
    adminRoleTitle: String(row.admin_role_title),
    notifyNewOrders: Boolean(row.notify_new_orders),
    notifyNewReservations: Boolean(row.notify_new_reservations),
    notifyDailyDigest: Boolean(row.notify_daily_digest),
    notifyReviews: Boolean(row.notify_reviews),
    taxPercent: Number(row.tax_percent),
    onlineReservationsEnabled: Boolean(row.online_reservations_enabled),
    conveyorAutoPlay: Boolean(row.conveyor_auto_play),
    currencySymbol: String(row.currency_symbol || '₹'),
  };
}

export function getPublicSiteConfig(): PublicSiteConfig {
  const prefs = getAdminPreferences();
  return {
    taxPercent: prefs.taxPercent,
    onlineReservationsEnabled: prefs.onlineReservationsEnabled,
    conveyorAutoPlay: prefs.conveyorAutoPlay,
    currencySymbol: prefs.currencySymbol,
  };
}

export function updateAdminPreferences(prefs: AdminDeskPreferences): AdminDeskPreferences {
  const db = getDb();
  db.prepare(
    `UPDATE admin_preferences
     SET admin_display_name = ?, admin_role_title = ?, notify_new_orders = ?,
         notify_new_reservations = ?, notify_daily_digest = ?, notify_reviews = ?,
         tax_percent = ?, online_reservations_enabled = ?, conveyor_auto_play = ?,
         currency_symbol = ?, updated_at = datetime('now')
     WHERE id = 'default'`
  ).run(
    prefs.adminDisplayName,
    prefs.adminRoleTitle,
    prefs.notifyNewOrders ? 1 : 0,
    prefs.notifyNewReservations ? 1 : 0,
    prefs.notifyDailyDigest ? 1 : 0,
    prefs.notifyReviews ? 1 : 0,
    prefs.taxPercent,
    prefs.onlineReservationsEnabled ? 1 : 0,
    prefs.conveyorAutoPlay ? 1 : 0,
    prefs.currencySymbol
  );
  return getAdminPreferences();
}

export function findOrCreateCustomer(input: {
  name: string;
  phone: string;
  email?: string;
  tier?: CustomerTier;
  notes?: string;
}): AdminCustomer {
  const db = getDb();
  const norm = normalizePhone(input.phone);
  const existing = db
    .prepare('SELECT * FROM customers WHERE normalized_phone = ? LIMIT 1')
    .get(norm) as Record<string, unknown> | undefined;

  if (existing) {
    const nextEmail = input.email && !existing.email ? input.email : String(existing.email || '');
    const nextNotes =
      input.notes && !existing.notes ? input.notes : String(existing.notes || '');
    if (nextEmail !== String(existing.email || '') || nextNotes !== String(existing.notes || '')) {
      db.prepare('UPDATE customers SET email = ?, notes = ? WHERE id = ?').run(
        nextEmail,
        nextNotes,
        String(existing.id)
      );
    }
    return {
      id: String(existing.id),
      name: String(existing.name),
      phone: String(existing.phone),
      email: nextEmail,
      registeredAt: String(existing.registered_at),
      tier: String(existing.tier) as CustomerTier,
      notes: nextNotes,
    };
  }

  const id = `cust-${crypto.randomUUID().slice(0, 8)}`;
  const registeredAt = new Date().toISOString().slice(0, 10);
  const tier: CustomerTier = input.tier ?? 'Regular';
  const email = input.email || '';
  const notes = input.notes || '';
  db.prepare(
    `INSERT INTO customers (id, name, phone, normalized_phone, email, tier, notes, registered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.name, input.phone, norm, email, tier, notes, registeredAt);

  return { id, name: input.name, phone: input.phone, email, registeredAt, tier, notes };
}

export function listCustomersAdmin(): AdminCustomer[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM customers ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const resRows = db
    .prepare('SELECT phone FROM reservations')
    .all() as Array<{ phone: string }>;
  const resCountByPhone = new Map<string, number>();
  for (const r of resRows) {
    const k = normalizePhone(r.phone);
    resCountByPhone.set(k, (resCountByPhone.get(k) ?? 0) + 1);
  }

  return rows.map((r) => {
    const phone = String(r.phone);
    const norm = String(r.normalized_phone || normalizePhone(phone));
    return {
      id: String(r.id),
      name: String(r.name),
      phone,
      email: String(r.email ?? ''),
      registeredAt: String(r.registered_at),
      tier: String(r.tier) as CustomerTier,
      notes: String(r.notes ?? ''),
      reservationCount: resCountByPhone.get(norm) ?? 0,
    };
  });
}

export function createCustomerAdmin(input: {
  name: string;
  phone: string;
  email: string;
  tier: CustomerTier;
  notes: string;
}): AdminCustomer {
  const db = getDb();
  const id = `cust-${crypto.randomUUID().slice(0, 8)}`;
  const norm = normalizePhone(input.phone);
  const registeredAt = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO customers (id, name, phone, normalized_phone, email, tier, notes, registered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.name, input.phone, norm, input.email, input.tier, input.notes, registeredAt);
  return {
    id,
    name: input.name,
    phone: input.phone,
    email: input.email,
    registeredAt,
    tier: input.tier,
    notes: input.notes,
    reservationCount: 0,
  };
}

export function updateCustomerAdmin(
  id: string,
  input: { name: string; phone: string; email: string; tier: CustomerTier; notes: string }
): AdminCustomer | null {
  const db = getDb();
  const norm = normalizePhone(input.phone);
  const result = db
    .prepare(
      `UPDATE customers SET name = ?, phone = ?, normalized_phone = ?, email = ?, tier = ?, notes = ? WHERE id = ?`
    )
    .run(input.name, input.phone, norm, input.email, input.tier, input.notes, id);
  if (result.changes === 0) return null;
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(id) as Record<string, unknown>;
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone),
    email: String(row.email ?? ''),
    registeredAt: String(row.registered_at),
    tier: String(row.tier) as CustomerTier,
    notes: String(row.notes ?? ''),
  };
}

export function deleteCustomerAdmin(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM customers WHERE id = ?').run(id);
  return result.changes > 0;
}

export function validateOfferCode(
  codeRaw: string,
  subtotal: number
): { offerId: string; code: string; title: string; discountPercent: number; discountAmount: number } {
  const db = getDb();
  const code = codeRaw.trim().toUpperCase();
  const row = db
    .prepare('SELECT * FROM offers WHERE UPPER(code) = ? LIMIT 1')
    .get(code) as Record<string, unknown> | undefined;

  if (!row || !Boolean(row.is_active)) {
    throw new OrderValidationError('Promo code is invalid or currently inactive.', 400);
  }
  const today = new Date().toISOString().slice(0, 10);
  const startDate = String(row.start_date);
  const endDate = String(row.end_date);
  if (today < startDate || today > endDate) {
    throw new OrderValidationError('This promo code is outside its valid date range.', 400);
  }
  const minOrder = Number(row.min_order);
  if (subtotal < minOrder) {
    throw new OrderValidationError(
      `Minimum order of ₹${minOrder.toLocaleString('en-IN')} is required for code ${code}.`,
      400
    );
  }
  const discountPercent = Number(row.discount_percent);
  const discountAmount = Math.round(subtotal * (discountPercent / 100));
  return {
    offerId: String(row.id),
    code: String(row.code),
    title: String(row.title),
    discountPercent,
    discountAmount,
  };
}

export function createOrderServer(input: {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  diningMode: DiningMode;
  tableOrAddress: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  items: Array<{ menuItemId: string; quantity: number }>;
  allowUnavailable?: boolean;
}): AdminOrder {
  const db = getDb();

  db.exec('BEGIN IMMEDIATE');
  try {
    const resolvedItems: OrderLineItem[] = [];
    const selectItemStmt = db.prepare(
      'SELECT id, name, price, is_available FROM menu_items WHERE id = ? LIMIT 1'
    );

    for (const line of input.items) {
      const menuRow = selectItemStmt.get(line.menuItemId) as
        | { id: string; name: string; price: number; is_available: number }
        | undefined;
      if (!menuRow) {
        throw new OrderValidationError('One of the selected dishes no longer exists.', 400);
      }
      if (!input.allowUnavailable && !menuRow.is_available) {
        throw new OrderValidationError(
          `${menuRow.name} is currently unavailable for ordering.`,
          400
        );
      }
      resolvedItems.push({
        menuItemId: menuRow.id,
        name: menuRow.name,
        quantity: line.quantity,
        unitPrice: Number(menuRow.price),
      });
    }

    const subtotal = resolvedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    let discountCode: string | null = null;
    let discountAmount = 0;

    if (input.couponCode && input.couponCode.trim().length > 0) {
      const applied = validateOfferCode(input.couponCode, subtotal);
      discountCode = applied.code;
      discountAmount = applied.discountAmount;
      db.prepare('UPDATE offers SET usage_count = usage_count + 1 WHERE id = ?').run(
        applied.offerId
      );
    }

    const prefs = getAdminPreferences();
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round(taxable * (prefs.taxPercent / 100));
    const total = taxable + taxAmount;

    const customer = findOrCreateCustomer({
      name: input.customerName,
      phone: input.customerPhone,
      email: input.customerEmail || '',
    });

    const id = `ord-${crypto.randomUUID().slice(0, 8)}`;
    const orderCode = `AH-${crypto.randomInt(10000, 99999)}`;
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO orders (
        id, order_code, customer_id, customer_name, customer_phone, customer_email,
        dining_mode, table_or_address, items_json, subtotal, discount_code,
        discount_amount, tax_amount, total, status, payment_status, payment_method,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 'Pending', ?, ?, ?)`
    ).run(
      id,
      orderCode,
      customer.id,
      input.customerName,
      input.customerPhone,
      input.customerEmail || '',
      input.diningMode,
      input.tableOrAddress,
      JSON.stringify(resolvedItems),
      subtotal,
      discountCode,
      discountAmount,
      taxAmount,
      total,
      input.paymentMethod,
      nowIso,
      nowIso
    );

    db.exec('COMMIT');

    return {
      id,
      orderCode,
      customerId: customer.id,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail || '',
      diningMode: input.diningMode,
      tableOrAddress: input.tableOrAddress,
      items: resolvedItems,
      subtotal,
      discountCode,
      discount: discountAmount,
      tax: taxAmount,
      total,
      status: 'Pending',
      paymentStatus: 'Pending',
      paymentMethod: input.paymentMethod,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function mapOrderRow(r: Record<string, unknown>): AdminOrder {
  let items: OrderLineItem[] = [];
  try {
    items = JSON.parse(String(r.items_json || '[]')) as OrderLineItem[];
  } catch {
    items = [];
  }
  return {
    id: String(r.id),
    orderCode: String(r.order_code),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    customerEmail: String(r.customer_email ?? ''),
    diningMode: String(r.dining_mode) as DiningMode,
    tableOrAddress: String(r.table_or_address),
    items,
    subtotal: Number(r.subtotal),
    discountCode: r.discount_code ? String(r.discount_code) : null,
    discount: Number(r.discount_amount ?? 0),
    tax: Number(r.tax_amount ?? 0),
    total: Number(r.total),
    status: String(r.status) as OrderStatus,
    paymentStatus: String(r.payment_status) as PaymentStatus,
    paymentMethod: String(r.payment_method) as PaymentMethod,
    createdAt: String(r.created_at),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  };
}

export function listOrdersAdmin(): AdminOrder[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapOrderRow);
}

export function updateOrderAdmin(
  id: string,
  patch: { status?: OrderStatus; paymentStatus?: PaymentStatus }
): AdminOrder | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return null;

  const nextStatus = patch.status ?? (String(existing.status) as OrderStatus);
  const nextPayment = patch.paymentStatus ?? (String(existing.payment_status) as PaymentStatus);
  const nowIso = new Date().toISOString();

  db.prepare(
    'UPDATE orders SET status = ?, payment_status = ?, updated_at = ? WHERE id = ?'
  ).run(nextStatus, nextPayment, nowIso, id);

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  return mapOrderRow(updated);
}

export function deleteOrderAdmin(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  return result.changes > 0;
}

function mapOfferRow(r: Record<string, unknown>): AdminOffer {
  return {
    id: String(r.id),
    title: String(r.title),
    code: String(r.code),
    description: String(r.description),
    discountPercent: Number(r.discount_percent),
    minOrder: Number(r.min_order),
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    isActive: Boolean(r.is_active),
    usageCount: Number(r.usage_count ?? 0),
  };
}

export function listOffersAdmin(): AdminOffer[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM offers ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapOfferRow);
}

export function createOfferAdmin(input: Omit<AdminOffer, 'id' | 'usageCount'>): AdminOffer {
  const db = getDb();
  const id = `off-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    `INSERT INTO offers (
      id, title, code, description, discount_percent, min_order, start_date, end_date, is_active, usage_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
  ).run(
    id,
    input.title,
    input.code.toUpperCase(),
    input.description,
    input.discountPercent,
    input.minOrder,
    input.startDate,
    input.endDate,
    input.isActive ? 1 : 0
  );
  const row = db.prepare('SELECT * FROM offers WHERE id = ?').get(id) as Record<string, unknown>;
  return mapOfferRow(row);
}

export function updateOfferAdmin(
  id: string,
  input: Partial<Omit<AdminOffer, 'id' | 'usageCount'>>
): AdminOffer | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM offers WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE offers
     SET title = ?, code = ?, description = ?, discount_percent = ?, min_order = ?,
         start_date = ?, end_date = ?, is_active = ?
     WHERE id = ?`
  ).run(
    input.title ?? String(existing.title),
    (input.code ?? String(existing.code)).toUpperCase(),
    input.description ?? String(existing.description),
    input.discountPercent ?? Number(existing.discount_percent),
    input.minOrder ?? Number(existing.min_order),
    input.startDate ?? String(existing.start_date),
    input.endDate ?? String(existing.end_date),
    input.isActive !== undefined ? (input.isActive ? 1 : 0) : Number(existing.is_active),
    id
  );
  const row = db.prepare('SELECT * FROM offers WHERE id = ?').get(id) as Record<string, unknown>;
  return mapOfferRow(row);
}

export function deleteOfferAdmin(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM offers WHERE id = ?').run(id);
  return result.changes > 0;
}

function mapGalleryRow(r: Record<string, unknown>): AdminGalleryItem {
  return {
    id: String(r.id),
    title: String(r.title),
    caption: String(r.caption),
    category: String(r.category) as GalleryCategory,
    imageUrl: String(r.image_url),
    isVisible: Boolean(r.is_visible),
    isFeatured: Boolean(r.is_featured),
    addedAt: String(r.added_at),
  };
}

export function listGalleryItems(visibleOnly: boolean): AdminGalleryItem[] {
  const db = getDb();
  const sql = visibleOnly
    ? 'SELECT * FROM gallery_items WHERE is_visible = 1 ORDER BY is_featured DESC, created_at DESC'
    : 'SELECT * FROM gallery_items ORDER BY created_at DESC';
  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map(mapGalleryRow);
}

export function createGalleryItemAdmin(
  input: Omit<AdminGalleryItem, 'id' | 'addedAt'>
): AdminGalleryItem {
  const db = getDb();
  const id = `gal-${crypto.randomUUID().slice(0, 8)}`;
  const addedAt = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO gallery_items (id, title, caption, category, image_url, is_visible, is_featured, added_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.title,
    input.caption,
    input.category,
    input.imageUrl,
    input.isVisible ? 1 : 0,
    input.isFeatured ? 1 : 0,
    addedAt
  );
  const row = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  return mapGalleryRow(row);
}

export function updateGalleryItemAdmin(
  id: string,
  input: Partial<Omit<AdminGalleryItem, 'id' | 'addedAt'>>
): AdminGalleryItem | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE gallery_items
     SET title = ?, caption = ?, category = ?, image_url = ?, is_visible = ?, is_featured = ?
     WHERE id = ?`
  ).run(
    input.title ?? String(existing.title),
    input.caption ?? String(existing.caption),
    input.category ?? String(existing.category),
    input.imageUrl ?? String(existing.image_url),
    input.isVisible !== undefined ? (input.isVisible ? 1 : 0) : Number(existing.is_visible),
    input.isFeatured !== undefined ? (input.isFeatured ? 1 : 0) : Number(existing.is_featured),
    id
  );
  const row = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  return mapGalleryRow(row);
}

export function deleteGalleryItemAdmin(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
  return result.changes > 0;
}

function mapReviewRow(r: Record<string, unknown>): AdminReview {
  return {
    id: String(r.id),
    customerName: String(r.customer_name),
    rating: Number(r.rating),
    dishOrVisit: String(r.dish_or_visit),
    comment: String(r.comment),
    createdAt: String(r.created_at),
    status: String(r.status) as ReviewStatus,
    adminReply: String(r.admin_reply ?? ''),
  };
}

export function listReviews(publishedOnly: boolean): AdminReview[] {
  const db = getDb();
  const sql = publishedOnly
    ? "SELECT * FROM reviews WHERE status = 'Published' ORDER BY created_ts DESC"
    : 'SELECT * FROM reviews ORDER BY created_ts DESC';
  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map(mapReviewRow);
}

export function createPublicReview(input: {
  customer_name: string;
  rating: number;
  dish_or_visit: string;
  comment: string;
}): AdminReview {
  const db = getDb();
  const id = `rev-${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO reviews (id, customer_name, rating, dish_or_visit, comment, status, admin_reply, created_at)
     VALUES (?, ?, ?, ?, ?, 'Pending', '', ?)`
  ).run(id, input.customer_name, input.rating, input.dish_or_visit, input.comment, createdAt);
  const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id) as Record<string, unknown>;
  return mapReviewRow(row);
}

export function updateReviewAdmin(
  id: string,
  patch: { status?: ReviewStatus; adminReply?: string }
): AdminReview | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return null;

  db.prepare('UPDATE reviews SET status = ?, admin_reply = ? WHERE id = ?').run(
    patch.status ?? String(existing.status),
    patch.adminReply !== undefined ? patch.adminReply : String(existing.admin_reply ?? ''),
    id
  );
  const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id) as Record<string, unknown>;
  return mapReviewRow(row);
}

export function deleteReviewAdmin(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  return result.changes > 0;
}

