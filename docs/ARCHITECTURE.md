# ARISE GLOBAL PROPERTIES — Central Architecture & Phase 1 Reference

**Brand:** ARISE GLOBAL PROPERTIES (`Find · Connect · Move Forward`)  
**Phase Completed:** Phase 1 — Foundation  
**Stack (Approved Option A):** Next.js 15 (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL + RLS + Auth + Storage)

---

## 1. System Architecture Overview

- **Frontend & SSR (`src/app/`, `src/components/`):**
  - Public Marketplace (`src/app/page.tsx`, `src/components/MarketplaceClient.tsx`)
  - Dedicated Administrator Portal (`src/app/secure-admin-access/page.tsx`)
  - Dedicated Super Administrator Portal (`src/app/secure-super-admin-access/page.tsx`)
- **Backend API & Domain Services (`src/app/api/`, `src/modules/`, `src/lib/`):**
  - `src/modules/countries/`: Multi-country registry with strict **India-only (`IN`) launch lock** (`AE`, `US`, `GB`, `SG`, `CA`, `AU`, `DE` disabled until Super Admin compliance checklist + MFA re-auth).
  - `src/modules/auth-rbac/`: RBAC role/permission matrix (`SUPER_ADMIN`, `ADMIN`, `VERIFICATION_OFFICER`, `LEGAL_REVIEWER`, `OWNER`, `BUYER_TENANT`, `REPRESENTATIVE`), strict portal separation, mandatory 2FA verification.
  - `src/modules/listings/`: Option C publication gate (new listings created strictly as `DRAFT` or `VERIFICATION_PENDING`, invisible to public search/guessed URLs until approved by an independent Admin/Super Admin).
  - `src/lib/crypto/`: AES-256-GCM DEK/KEK envelope encryption with AAD & key rotation (`envelope.ts`), Argon2id PHC password hashing (`password.ts`), salted SHA-256 OTP & single-use recovery codes (`otp.ts`).
  - `src/lib/mfa/`: RFC 6238 TOTP generator/verifier with time-step replay protection (`totp.ts`).
  - `src/lib/auth/`: Server-backed JWT + session revocation store (`session.ts`, `guards.ts`).
- **Database & RLS (`supabase/`):**
  - [202612010001_phase1_foundation.sql](file:///v:/Project/Arise-Housing/supabase/migrations/202612010001_phase1_foundation.sql)
  - [seed.sql](file:///v:/Project/Arise-Housing/supabase/seed.sql)
  - [DATABASE.md](file:///v:/Project/Arise-Housing/docs/DATABASE.md)

---

## 2. Multi-Agent Responsibilities

| Agent | Domain Ownership | Phase 1 Deliverables |
| :--- | :--- | :--- |
| **1. Main Architect & Orchestrator** | `docs/`, `package.json`, `tsconfig.json`, `src/types/` | Blueprint, shared contracts, Phase 1 integration & acceptance verification |
| **2. UI/UX Designer** | `docs/design-system.md`, Tailwind tokens | Color/type system, 3-indicator verification design, portal separation UI |
| **3. Frontend Developer** | `src/app/`, `src/components/` | Public India marketplace, OTP modal, private draft modal, `/secure-admin-access`, `/secure-super-admin-access` |
| **4. Backend Developer** | `src/app/api/`, `src/modules/`, `src/lib/auth/` | Auth/OTP/MFA routes, RBAC guards, Option C listing gates, ported marketplace endpoints |
| **5. Database Engineer** | `supabase/migrations/`, `supabase/seed.sql`, `docs/DATABASE.md` | 34 relational tables, RLS on every exposed table, India-only seed |
| **6. QA & Security Engineer** | `tests/` | Automated Phase 1 suite (`tests/phase1-foundation.test.ts`) + legacy parity verification |
| **7. Crypto & AppSec Specialist** | `src/lib/crypto/`, `src/lib/mfa/`, `docs/SECURITY_MODEL.md` | AES-256-GCM envelope crypto, Argon2id, RFC 6238 TOTP, threat model & limitations |

---

## 3. Phase 1 API Contracts

### Public & Marketplace
- `GET /api/health` — Service health & `launchCountry: "IN"`
- `GET /api/regions`, `GET /api/regions/locate` — Enabled countries (`IN` only) and nearest Indian city matching
- `POST /api/auth/request-otp`, `POST /api/auth/verify-otp`, `GET|PATCH /api/auth/me`, `POST /api/auth/logout`
- `GET|POST /api/listings`, `GET /api/listings/[id]` (Option C enforced)
- `POST /api/wishlist/toggle`, `GET /api/credits/plans`, `POST /api/credits/purchase`, `POST /api/contacts/unlock`
- `GET|POST /api/listings/[id]/messages`, `GET|POST /api/visits`, `GET|POST /api/agreements`, `GET /api/notifications`, `POST /api/notifications/read`

### Privileged Admin & Super Admin (Mandatory 2FA, Zero Public Registration)
- `POST /api/admin-auth/login` (Step 1: Argon2id password check -> issues `challengeId` only)
- `POST /api/admin-auth/fallback-otp` (Optional OTP sent ONLY to pre-verified email on file)
- `POST /api/admin-auth/verify-mfa` (Step 2: TOTP / EMAIL_OTP / single-use RECOVERY_CODE -> issues MFA-verified portal session)
- `GET /api/admin-auth/me`, `POST /api/admin-auth/logout`, `POST /api/admin-auth/reauth`
- `POST /api/admin/listings/[id]/approve` (Prevents self-approval)
- `GET|POST /api/super-admin/countries`, `POST /api/super-admin/admins`, `POST /api/super-admin/sessions/revoke`, `GET /api/super-admin/audit`

---

## 4. Environment Variables & Deployment

See [.env.example](file:///v:/Project/Arise-Housing/.env.example). Never expose `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `ARISE_KMS_KEK_*`, or `BOOTSTRAP_SUPER_ADMIN_SECRET` to browser bundles.

### Super Administrator Bootstrap (CLI-Only)
```powershell
npm.cmd run bootstrap:super-admin -- <BOOTSTRAP_SUPER_ADMIN_SECRET>
```
Locked permanently after the first Super Administrator is created (`bootstrapLocked = true`).
