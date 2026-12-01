# ARISE GLOBAL PROPERTIES — Database Architecture & Migrations (Phase 1)

**Engine:** PostgreSQL (Supabase)  
**Migration:** [202612010001_phase1_foundation.sql](file:///v:/Project/Arise-Housing/supabase/migrations/202612010001_phase1_foundation.sql)  
**Seed Data:** [seed.sql](file:///v:/Project/Arise-Housing/supabase/seed.sql)

---

## 1. Relational Domains Implemented in Phase 1

### Domain A — Users, RBAC & Privileged MFA
- `profiles`: Primary identity profile with `active_role`, `country_code`, `city_id`, `contact_credits`, and `status`.
- `roles`, `role_permissions`, `user_roles`: Server-enforced RBAC across `SUPER_ADMIN`, `ADMIN`, `VERIFICATION_OFFICER`, `LEGAL_REVIEWER`, `OWNER`, `BUYER_TENANT`, and `REPRESENTATIVE`.
- `admin_accounts`: Stores privileged portal binding (`ADMIN` vs `SUPER_ADMIN`), Argon2id password hashes, lockout counters, `bootstrap_locked`, and `must_reauth_for_critical`.
- `mfa_methods`: Stores envelope-encrypted TOTP secrets (`secret_ciphertext`, `secret_key_version`), WebAuthn credentials (`credential_id`, `public_key_cbor`, `counter`), and verified fallback channels.
- `mfa_challenges`: Tracks short-lived MFA challenges (`5 min` expiry), attempt counters (`max_attempts = 5`), `consumed_at`, and `invalidated_at`.
- `recovery_codes`: Salted SHA-256 hashes of single-use recovery codes (`used_at` enforced).
- `user_sessions`: Server-backed session records enabling immediate **session revocation** (`revoked_at`), MFA level verification, and critical-action re-authentication timestamps (`reauth_verified_at`).
- `admin_access_audit_logs`: Immutable audit log of privileged logins, MFA verifications, lockouts, and session revocations.

### Domain B — Countries & Locations (India-Only Launch Lock)
- `countries`, `country_settings`, `country_currency_settings`, `country_address_formats`, `country_tax_and_fee_settings`, `country_payment_settings`, `country_compliance_settings`
- `regions_and_states`, `cities`, `localities`
- `country_property_types`, `country_document_types`, `country_verification_rules`, `country_registry_integrations`
- **Launch Enforcement:** `IN` (India) is the only row seeded with `is_enabled = true` and `launch_status = 'ENABLED'`. `AE`, `US`, `GB`, `SG`, `CA`, `AU`, `DE` are seeded with `is_enabled = false` and `launch_status = 'DISABLED'`.

### Domain C Foundation — Option C Listing State Machine
- `properties`, `property_listings`, `listing_status_history`
- Implements the 15-state lifecycle (`DRAFT` → `SUBMITTED` → ... → `PUBLISHED` / `REJECTED` / `SUSPENDED` / `EXPIRED` / `SOLD` / `RENTED` / `WITHDRAWN`) and the 3 distinct verification flags (`identity_verified`, `document_authenticity_checked`, `ownership_authority_verified`).

---

## 2. Row Level Security (RLS) Enforcement

- **RLS is enabled on all 34 Phase 1 tables.**
- `countries`, `cities`, `regions_and_states`, `country_property_types`: Public `SELECT` policies require `is_enabled = true AND launch_status = 'ENABLED'`.
- `property_listings`: Public `SELECT` strictly requires `status = 'PUBLISHED'`, unexpired `expires_at`, and `countries.is_enabled = true`. Drafts (`DRAFT`) and pending listings are readable only by `creator_id`, `owner_id`, `ADMIN`, or `SUPER_ADMIN`.
- Privileged tables (`admin_accounts`, `mfa_methods`, `mfa_challenges`, `recovery_codes`, `otp_challenges`, `security_events`) expose **zero** direct public/anon policies and are accessed exclusively via server-side service role after RBAC + MFA verification.
