# ARISE GLOBAL PROPERTIES — Security Model & Known Limitations (Phase 1)

> **Security Principle:** No software system can truthfully claim to be 100% secure. This document details implemented controls, architectural boundaries, and current Phase 1 limitations.

---

## 1. Controls Implemented in Phase 1

1. **Mandatory Admin & Super Admin 2FA:**
   - Dedicated portals `/secure-admin-access` and `/secure-super-admin-access` with `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`.
   - Zero public admin registration. Initial Super Admin created solely via `scripts/bootstrap-super-admin.ts` (one-time `bootstrapLocked` latch).
   - Step 1 (`POST /api/admin-auth/login`) verifies Argon2id password hash (`m=65536, t=3, p=1`), enforces portal binding (`ADMIN` vs `SUPER_ADMIN`), triggers 15-minute lockout + `security_events` alert after 5 consecutive failures, and issues ONLY a 5-minute MFA challenge.
   - Step 2 (`POST /api/admin-auth/verify-mfa`) verifies fresh RFC 6238 TOTP (with `lastUsedStep` replay protection), pre-verified Email OTP fallback (5-min expiry, prior OTP invalidation), or single-use salted SHA-256 recovery code (`usedAt` enforced + security notification).
   - Zero "remember this device" bypass.
   - Super Admin critical actions (`/api/super-admin/countries`, `/api/super-admin/admins`, `/api/super-admin/sessions/revoke`) enforce fresh TOTP re-authentication (`reauthVerifiedAt` within 10 minutes).
2. **Session Revocation & Portal Isolation:**
   - All JWTs reference a server-side `user_sessions` ID (`sid`). Logging out or suspending an account immediately marks `revokedAt`, causing all subsequent requests with that JWT to fail with `401`.
3. **Envelope Encryption (`src/lib/crypto/envelope.ts`):**
   - `AES-256-GCM` with a fresh 256-bit DEK and unique 96-bit nonces per record, AAD binding (`table:record_id:purpose`), and versioned KEK rotation (`rotateEnvelopeKey`).
4. **India-Only Launch Lock & Option C Privacy:**
   - Non-India countries are disabled at the catalog/DB layer and blocked in public endpoints (`403 COUNTRY_DISABLED`).
   - Draft/pending listings return uniform `404` on unauthenticated or unauthorized URL guesses and are excluded from public search.

---

## 2. Phase 1 Known Limitations & Planned Phases

- **Runtime Store Mode:** While the full Supabase PostgreSQL schema & RLS migration ([202612010001_phase1_foundation.sql](file:///v:/Project/Arise-Housing/supabase/migrations/202612010001_phase1_foundation.sql)) is authored, the Phase 1 API server currently uses the in-memory `platform-store.ts` when live Supabase credentials are not configured; wiring live Supabase queries + Supabase Auth + Storage buckets will be completed before production launch alongside live Supabase project provisioning.
- **KMS Integration:** Local KEKs are loaded via versioned environment variables (`ARISE_KMS_KEK_V1`, etc.); production deployment should plug in a managed KMS/HSM provider implementing `KmsKeyProvider`.
- **WebAuthn Passkeys:** `@simplewebauthn/server` & `@simplewebauthn/browser` are installed and `mfa_methods` schema columns (`credential_id`, `public_key_cbor`, `counter`) are ready; browser passkey ceremony routes will be wired alongside TOTP in the next iteration.
- **Rate Limiting:** Current `rate-limit.ts` uses process-local memory; production horizontal scaling requires Redis/Upstash + Cloudflare WAF rate limiting.
- **Legacy Files Preserved:** `backend/` and `frontend/` are intentionally kept intact per user condition #4 until final retirement approval after Phase 1 verification.
