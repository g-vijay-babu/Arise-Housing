# ARISE GLOBAL PROPERTIES

> **Find · Connect · Move Forward** — *Together, We Build a Better Living!*

## Architecture

- **Web App & API (`src/`):** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4:
  - **Public India Marketplace (`/` & `/listings/[id]`):** India-only (`IN`) launch lock, 4 property categories (`RESIDENTIAL`, `COMMERCIAL`, `INDUSTRIAL`, `LAND`) with category-specific filters, nearest-city geolocation (`/api/regions/locate`), OTP authentication (`/api/auth/*`), wishlist, contact credits, owner contact unlock, messaging, visit scheduling, and agreement draft preparation.
  - **Owner Dashboard (`/owner`):** OTP-verified Property Owner / Representative workspace to create private `DRAFT` / `VERIFICATION_PENDING` listings across all 4 categories, upload private media/floor plans (`/api/listings/[id]/media` + signed `/api/media/[id]/signed`), switch cover photos, and manage listing lifecycle under Option C privacy.
  - **Privileged Portals (`/secure-admin-access` & `/secure-super-admin-access`):** Mandatory fresh 2FA (Argon2id + RFC 6238 TOTP / pre-verified Email OTP / single-use Recovery Codes), Option C listing verification & moderation queue, Super Admin country launch gates, and immutable audit logs.
- **Persistence:**
  - Local out-of-the-box persistence writes runtime state to `data/platform-state.json` and private media objects to `data/private-media/` (gitignored).
  - Production PostgreSQL schema & Row Level Security policies are defined in [202612010001_phase1_foundation.sql](file:///v:/Project/Arise-Housing/supabase/migrations/202612010001_phase1_foundation.sql) and [seed.sql](file:///v:/Project/Arise-Housing/supabase/seed.sql).

## Run Locally

1. Copy [.env.example](file:///v:/Project/Arise-Housing/.env.example) to `.env.local` (optional for local dev; demo OTP and local disk persistence work out of the box).
2. Install dependencies and start the Next.js server:

```powershell
npm.cmd install
npm.cmd run dev
```

3. Open `http://localhost:3000` in your browser (or `http://localhost:3000/owner` for the Owner Dashboard).

### Bootstrap Super Administrator (Optional CLI)

```powershell
npm.cmd run bootstrap:super-admin -- <BOOTSTRAP_SUPER_ADMIN_SECRET>
```

Then sign in at `http://localhost:3000/secure-super-admin-access`.

## Verification Commands

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```
