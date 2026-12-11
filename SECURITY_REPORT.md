# Security Architecture & Verification Report — Noor Mahal

## 1. Authentication & Session Design

- **No Client Storage for Credentials**: Administrator authentication tokens are never written to `localStorage` or `sessionStorage`. Active sessions reside strictly in in-memory React state (`AdminSession`) with automatic expiration timers matching the signed token TTL (`4 hours`).
- **Password Hashing**: Passwords set via first-run setup (`/api/auth/setup`), password change (`/api/auth/change-password`), or recovery (`/api/auth/recover`) are hashed with Node's `crypto.scryptSync` using a unique 16-byte random salt per password and compared using `crypto.timingSafeEqual`.
- **Signed Tokens & Server-Side Role Verification**: Admin tokens use HMAC-SHA256 signatures verified on every protected `/api/admin/*` request by `requireAdmin` (`src/server/app.ts`), which also re-verifies the administrator's profile role (`'admin'`) in the database on every call.
- **One-Time Atomic Setup & Recovery**: When `ADMIN_PASSCODE` is not provided in environment secrets, `/api/auth/setup` allows claiming the administrator account exactly once; subsequent requests return `409 Conflict`. Password resets (`/api/auth/recover`) require a server-configured `ADMIN_RECOVERY_KEY` checked with constant-time comparison.

---

## 2. Input Validation, Database Safety & Anti-Abuse

- **Schema Validation**: All public reservation submissions and admin mutations (categories, dishes, reservation status updates, website settings, password changes) are validated server-side with `zod` (`src/utils/validation.ts`) before reaching persistence.
- **SQL Injection Prevention**: Every SQLite query in `src/server/db.ts` and `src/server/app.ts` uses parameterized prepared statements (`?` placeholders) with `PRAGMA foreign_keys = ON`.
- **Anti-Spam & Rate Limiting**:
  - Reservation submissions (`POST /api/reservations`) enforce sliding-window IP rate limiting (`8` requests / `15` minutes) and validate a hidden `website` honeypot field.
  - Admin login and recovery endpoints (`POST /api/auth/login`, `POST /api/auth/recover`) enforce sliding-window rate limiting (`10` attempts / `15` minutes).
- **Safe File Uploads**: `POST /api/admin/upload` accepts a single multipart file up to `5 MB`, checks `.jpg`/`.jpeg`/`.png`/`.webp` extensions, verifies raw binary magic bytes (`FF D8 FF`, `89 50 4E 47`, `RIFF....WEBP`) against claimed MIME types, ignores user-supplied filenames in favor of `crypto.randomUUID()`, and validates canonical `path.resolve` containment inside `public/uploads/`.

---

## 3. HTTP Headers, CORS & Error Handling

- **Security Headers**: Applied on Express responses (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security` over HTTPS, and production `Content-Security-Policy` scoped to self and Google Maps/Fonts origins). `X-Powered-By` is disabled.
- **Strict CORS**: API routes never emit `Access-Control-Allow-Origin: *`; origins are echoed only when matching the configured `APP_URL` or active `Host` header.
- **Safe Error Responses**: Global Express error handling sanitizes exceptions and returns clean JSON errors without stack traces or database details.
- **Audit Logging**: Login attempts, password updates, menu/category edits, image uploads, reservation state changes, and website settings updates are recorded in `admin_activity_logs`.

---

## 4. Supabase RLS & Edge Function Blueprint

For production Postgres deployments (`supabase/`):
- `001_initial_schema.sql` & `002_rls_policies.sql` enable Row-Level Security on every table, permitting anonymous read-only access solely to active public menu items/categories and non-sensitive restaurant settings while isolating reservation reads/updates and menu writes strictly to verified admins (`public.is_admin()`).
- `003_storage_buckets.sql` enforces `5 MB` max upload size and image-only MIME types in `menu-images`.
- `supabase/functions/submit-reservation/index.ts` handles validated public booking inserts server-side with `service_role`.

---

## 5. Known Scope Boundaries & Operational Recommendations

- **Multi-Factor Authentication (MFA/TOTP)**: The local Node preview backend uses `scrypt` + HMAC tokens without TOTP enrollment. When deploying with hosted **Supabase Authentication**, enable TOTP MFA in the Supabase Auth dashboard for all administrator accounts.
- **Rate Limiter Persistence**: The Express `SlidingWindowRateLimiter` stores windows in server process memory; multi-instance horizontal deployments should pair it with Redis or Supabase Edge rate limiting.
- **Google Maps Key Restrictions**: Restrict `VITE_GOOGLE_MAPS_API_KEY` in Google Cloud Console to your production HTTP referrers and the Maps JavaScript API before public launch.
