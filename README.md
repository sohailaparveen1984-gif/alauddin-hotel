# Noor Mahal — Royal Mughlai Dining & Admin Platform

**Noor Mahal** is a full-stack luxury Mughlai restaurant application featuring a scroll-driven Chicken Dum Biryani ingredient ballet (`GSAP` + `ScrollTrigger` + `Lenis`), a dynamic menu and table reservation experience, Google Maps integration (`@vis.gl/react-google-maps`), and a protected operations dashboard (`/admin`).

---

## Architecture Overview

- **Frontend (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, GSAP ScrollTrigger, Framer Motion (`motion/react`), Lenis smooth scrolling, Lucide icons, and `@vis.gl/react-google-maps`.
- **Backend (`server.ts`, `src/server/`)**: Express server wrapping Vite in development and serving static production assets, backed by Node's built-in relational SQLite (`node:sqlite`, `PRAGMA foreign_keys = ON`) stored at `data/restaurant.sqlite`.
- **Supabase Production Blueprint (`supabase/`)**: Full PostgreSQL schema, Row-Level Security (RLS) policies, Storage bucket policies, and validated Edge Function (`submit-reservation`) for hosted Supabase deployments.

---

## Public & Admin Routes

- `/` — Home page with **Scene 1: The Ingredient Ballet**, **Scene 2: Scroll-Driven Dum Assembly**, and **Scene 3: The Final Masterpiece** (`"YOUR TABLE IS WAITING."`), followed by Signature Dishes, Heritage Introduction, Guest Impressions, and Reservation Call-to-Action.
- `/menu` — Full database-driven menu across 8 authentic Mughlai categories with category, dietary (`Signature`, `Non-Veg`, `Vegetarian`), and live search filters.
- `/about` — Heritage narrative, culinary pillars, and dining atmosphere.
- `/contact` — Validated table reservation form with anti-spam honeypot & rate limiting, restaurant contact details, and interactive Google Map.
- `/admin` — Protected Operations Dashboard (`Overview`, `Reservations`, `Menu & Categories`, `Website & Security`).

---

## Getting Started Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` (or configure secrets in AI Studio Settings):
   - `VITE_GOOGLE_MAPS_API_KEY` — Google Maps JavaScript API key (`@vis.gl/react-google-maps`).
   - `ADMIN_PASSCODE` *(optional)* — Pre-set administrator password via server secrets. If omitted, `/admin` presents a one-time atomic setup screen (`POST /api/auth/setup`) so you can claim the administrator email and password (`scrypt` hashed) cleanly on first visit.
   - `ADMIN_SESSION_SECRET` *(recommended in production)* — Cryptographic secret used to sign HMAC-SHA256 admin session tokens.
   - `ADMIN_RECOVERY_KEY` *(optional)* — Server-side recovery key enabling `/api/auth/recover` password resets.

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   The app and API listen on `http://localhost:3000`.

4. **Build and run for production**:
   ```bash
   npm run build
   npm start
   ```

---

## Deploying to Supabase (PostgreSQL + Auth + Storage + Edge Functions)

If deploying the persistence layer to hosted Supabase instead of the local SQLite server:

1. Create a Supabase project and note your `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. Run the SQL migrations in order inside the Supabase SQL Editor or via `supabase db push`:
   1. `supabase/migrations/001_initial_schema.sql` — Creates `profiles`, `restaurant_settings`, `menu_categories`, `menu_items`, `reservations`, `admin_activity_logs`, indexes, and `updated_at` triggers.
   2. `supabase/migrations/002_rls_policies.sql` — Enables RLS across all tables and restricts admin mutations to authenticated users with `profiles.role = 'admin'`.
   3. `supabase/migrations/003_storage_buckets.sql` — Configures the `menu-images` bucket (`5 MB` limit, JPEG/PNG/WebP MIME restriction, admin-only write/delete).
3. Deploy the reservation Edge Function:
   ```bash
   supabase functions deploy submit-reservation
   ```
4. Create your first admin user in Supabase Auth (with MFA/TOTP enabled in Project Auth settings) and promote their `profiles.role` to `'admin'` via SQL.

---

## Running Automated Tests

Unit, validation, math, and server penetration/auth tests run using Node's native test runner via `tsx`:

```bash
npx --yes tsx --test src/utils/validation.test.ts src/utils/balletMath.test.ts src/server/security.test.ts
```

Typecheck and lint:
```bash
npm run lint
```
