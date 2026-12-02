-- ==============================================================================
-- ARISE GLOBAL PROPERTIES — Phase 1 Foundation Migration
-- Stack: PostgreSQL (Supabase) with Mandatory Row Level Security (RLS)
-- ==============================================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. Helper Functions for RLS & Updated Timestamps
-- ------------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 2. Domain B — Countries & Locations (India-Only Enabled at Launch)
-- ------------------------------------------------------------------------------
create table if not exists public.countries (
  code char(2) primary key,
  name text not null,
  flag text not null default '',
  dial_code text not null,
  currency_code char(3) not null,
  currency_symbol text not null,
  is_enabled boolean not null default false,
  launch_status text not null default 'DISABLED'
    check (launch_status in ('DISABLED', 'PENDING_COMPLIANCE', 'ENABLED')),
  activated_by uuid null,
  activated_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.country_settings (
  country_code char(2) primary key references public.countries(code) on delete cascade,
  legal_framework_approved boolean not null default false,
  verification_process_approved boolean not null default false,
  identity_rules_approved boolean not null default false,
  document_rules_approved boolean not null default false,
  registry_integrations_approved boolean not null default false,
  address_format_approved boolean not null default false,
  currency_approved boolean not null default false,
  payment_providers_approved boolean not null default false,
  tax_rules_approved boolean not null default false,
  agreement_rules_approved boolean not null default false,
  privacy_rules_approved boolean not null default false,
  local_support_ready boolean not null default false,
  super_admin_notes text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.country_currency_settings (
  country_code char(2) primary key references public.countries(code) on delete cascade,
  currency_code char(3) not null,
  currency_symbol text not null,
  decimal_places integer not null default 0,
  numbering_system text not null default 'INDIAN' check (numbering_system in ('INDIAN', 'INTERNATIONAL')),
  updated_at timestamptz not null default now()
);

create table if not exists public.country_address_formats (
  country_code char(2) primary key references public.countries(code) on delete cascade,
  postal_code_label text not null default 'PIN Code',
  postal_code_regex text not null default '^[1-9][0-9]{5}$',
  requires_district boolean not null default true,
  requires_locality boolean not null default true,
  format_template text not null default '{address_line}, {locality}, {city}, {state} - {postal_code}',
  updated_at timestamptz not null default now()
);

create table if not exists public.country_tax_and_fee_settings (
  country_code char(2) primary key references public.countries(code) on delete cascade,
  tax_name text not null default 'GST',
  default_tax_rate_bps integer not null default 1800,
  stamp_duty_applicable boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.country_payment_settings (
  country_code char(2) primary key references public.countries(code) on delete cascade,
  supported_gateways text[] not null default array[]::text[],
  escrow_supported boolean not null default false,
  upi_supported boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.country_compliance_settings (
  country_code char(2) primary key references public.countries(code) on delete cascade,
  data_protection_law text not null default 'DPDP Act, 2023',
  rera_applicable boolean not null default true,
  privacy_policy_version text not null default '2026.1',
  updated_at timestamptz not null default now()
);

create table if not exists public.regions_and_states (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code) on delete cascade,
  code text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (country_code, code)
);

create table if not exists public.cities (
  id text primary key,
  country_code char(2) not null references public.countries(code) on delete cascade,
  state_id uuid null references public.regions_and_states(id) on delete set null,
  name text not null,
  region_label text not null,
  lat double precision not null,
  lng double precision not null,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.localities (
  id uuid primary key default gen_random_uuid(),
  city_id text not null references public.cities(id) on delete cascade,
  country_code char(2) not null references public.countries(code) on delete cascade,
  name text not null,
  postal_code text null,
  lat double precision null,
  lng double precision null,
  created_at timestamptz not null default now()
);

create table if not exists public.country_property_types (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code) on delete cascade,
  category text not null check (category in ('RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'LAND')),
  code text not null,
  label text not null,
  is_active boolean not null default true,
  unique (country_code, code)
);

create table if not exists public.country_document_types (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code) on delete cascade,
  code text not null,
  label text not null,
  evidence_weight text not null check (evidence_weight in ('TITLE_INSTRUMENT', 'REGISTRY_ENCUMBRANCE', 'REVENUE_RECORD', 'IDENTITY', 'AUTHORISATION', 'SUPPORTING_TAX_UTILITY')),
  is_mandatory_for_sale boolean not null default false,
  is_mandatory_for_rent boolean not null default false,
  unique (country_code, code)
);

create table if not exists public.country_verification_rules (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code) on delete cascade,
  rule_code text not null,
  description text not null,
  requires_human_review boolean not null default true,
  unique (country_code, rule_code)
);

create table if not exists public.country_registry_integrations (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code) on delete cascade,
  state_code text null,
  portal_name text not null,
  integration_mode text not null default 'MANUAL_ONLY'
    check (integration_mode in ('MANUAL_ONLY', 'OFFICIAL_API_ADAPTER')),
  is_active boolean not null default false
);

-- ------------------------------------------------------------------------------
-- 3. Domain A — Users, RBAC & Privileged MFA
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique null,
  full_name text not null,
  email text unique null,
  phone text unique null,
  active_role text not null default 'BUYER_TENANT',
  country_code char(2) not null default 'IN' references public.countries(code),
  city_id text null references public.cities(id),
  city_name text null,
  contact_credits integer not null default 0 check (contact_credits >= 0),
  verified_channels text[] not null default array[]::text[],
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED', 'LOCKED', 'DELETED')),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.roles (
  code text primary key
    check (code in ('SUPER_ADMIN', 'ADMIN', 'VERIFICATION_OFFICER', 'OWNER', 'BUYER_TENANT', 'REPRESENTATIVE', 'LEGAL_REVIEWER')),
  name text not null,
  description text not null,
  is_privileged boolean not null default false
);

create table if not exists public.role_permissions (
  role_code text not null references public.roles(code) on delete cascade,
  permission_code text not null,
  description text not null default '',
  primary key (role_code, permission_code)
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_code text not null references public.roles(code) on delete cascade,
  assigned_by uuid null references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, role_code)
);

create table if not exists public.admin_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  portal_type text not null check (portal_type in ('ADMIN', 'SUPER_ADMIN')),
  password_hash text not null,
  must_reauth_for_critical boolean not null default true,
  bootstrap_locked boolean not null default false,
  failed_login_attempts integer not null default 0,
  locked_until timestamptz null,
  suspended_at timestamptz null,
  suspended_reason text null,
  last_login_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mfa_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  method_type text not null check (method_type in ('TOTP', 'WEBAUTHN', 'EMAIL_OTP_FALLBACK', 'SMS_OTP_FALLBACK')),
  label text not null default 'Authenticator',
  secret_ciphertext text null,
  secret_key_version text null,
  credential_id text null,
  public_key_cbor text null,
  counter bigint not null default 0,
  transports text[] not null default array[]::text[],
  verified_at timestamptz null,
  is_primary boolean not null default false,
  revoked_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.mfa_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  portal_type text not null check (portal_type in ('ADMIN', 'SUPER_ADMIN')),
  challenge_type text not null check (challenge_type in ('TOTP', 'WEBAUTHN', 'EMAIL_OTP', 'SMS_OTP', 'RECOVERY_CODE')),
  otp_hash text null,
  salt text null,
  webauthn_challenge text null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  expires_at timestamptz not null,
  consumed_at timestamptz null,
  invalidated_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null,
  salt text not null,
  used_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  portal_scope text not null default 'PUBLIC' check (portal_scope in ('PUBLIC', 'ADMIN', 'SUPER_ADMIN')),
  mfa_verified_at timestamptz null,
  mfa_level text not null default 'NONE' check (mfa_level in ('NONE', 'OTP', 'TOTP', 'WEBAUTHN', 'RECOVERY_CODE')),
  reauth_verified_at timestamptz null,
  ip_hash text null,
  user_agent text null,
  expires_at timestamptz not null,
  revoked_at timestamptz null,
  revocation_reason text null,
  created_at timestamptz not null default now()
);

create table if not exists public.otp_challenges (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  channel text not null check (channel in ('phone', 'gmail', 'email')),
  user_type text not null check (user_type in ('OWNER', 'BUYER_TENANT')),
  mode text not null check (mode in ('signup', 'login')),
  full_name text null,
  country_code char(2) not null references public.countries(code),
  city_id text not null references public.cities(id),
  otp_hash text not null,
  salt text not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  expires_at timestamptz not null,
  consumed_at timestamptz null,
  invalidated_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_access_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid null references public.profiles(id) on delete set null,
  portal_type text not null check (portal_type in ('ADMIN', 'SUPER_ADMIN')),
  event_type text not null,
  outcome text not null check (outcome in ('SUCCESS', 'FAILURE', 'BLOCKED')),
  reason text null,
  target_user_id uuid null references public.profiles(id) on delete set null,
  ip_hash text null,
  user_agent text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 4. Domain C — Option C Listing Foundation (Expanded in Phase 2)
-- ------------------------------------------------------------------------------
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code),
  category text not null check (category in ('RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'LAND')),
  property_type_code text not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.property_listings (
  id uuid primary key default gen_random_uuid(),
  reference_no text unique not null,
  property_id uuid not null references public.properties(id) on delete cascade,
  creator_id uuid not null references public.profiles(id),
  owner_id uuid not null references public.profiles(id),
  country_code char(2) not null references public.countries(code),
  city_id text not null references public.cities(id),
  neighborhood text not null,
  purpose text not null check (purpose in ('SALE', 'RENT')),
  status text not null default 'DRAFT' check (status in (
    'DRAFT',
    'SUBMITTED',
    'AUTOMATED_CHECKS_PENDING',
    'VERIFICATION_PENDING',
    'ADDITIONAL_DOCUMENTS_REQUIRED',
    'LEGAL_REVIEW_REQUIRED',
    'ADMIN_APPROVAL_PENDING',
    'APPROVED',
    'PUBLISHED',
    'REJECTED',
    'SUSPENDED',
    'EXPIRED',
    'SOLD',
    'RENTED',
    'WITHDRAWN'
  )),
  title text not null,
  price_amount numeric(16, 2) not null check (price_amount > 0),
  currency_code char(3) not null default 'INR',
  bedrooms integer null,
  bathrooms numeric(4, 1) null,
  area_sqft integer not null check (area_sqft > 0),
  furnished text not null default 'Semi-Furnished',
  amenities text[] not null default array[]::text[],
  identity_verified boolean not null default false,
  document_authenticity_checked boolean not null default false,
  ownership_authority_verified boolean not null default false,
  expires_at timestamptz null,
  published_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_status_history (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.property_listings(id) on delete cascade,
  from_status text null,
  to_status text not null,
  changed_by uuid null references public.profiles(id) on delete set null,
  reason text null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 5. Marketplace Continuity & Governance Tables
-- ------------------------------------------------------------------------------
create table if not exists public.favourites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.property_listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null,
  balance_after integer not null,
  reason text not null,
  reference_id text null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'SYSTEM',
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid null references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  reason text null,
  outcome text not null default 'SUCCESS',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  event_type text not null,
  actor_user_id uuid null references public.profiles(id) on delete set null,
  ip_hash text null,
  details jsonb not null default '{}'::jsonb,
  resolved_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid null references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 6. Indexes
-- ------------------------------------------------------------------------------
create index if not exists idx_cities_country_active on public.cities(country_code, is_active);
create index if not exists idx_user_roles_user_active on public.user_roles(user_id, is_active);
create index if not exists idx_mfa_challenges_user_expires on public.mfa_challenges(user_id, expires_at);
create index if not exists idx_user_sessions_user_active on public.user_sessions(user_id, revoked_at, expires_at);
create index if not exists idx_listings_published_search
  on public.property_listings(country_code, city_id, purpose, price_amount)
  where status = 'PUBLISHED';
create index if not exists idx_audit_logs_actor_created on public.audit_logs(actor_user_id, created_at desc);
create index if not exists idx_admin_access_logs_created on public.admin_access_audit_logs(created_at desc);

-- ------------------------------------------------------------------------------
-- 7. Triggers for updated_at
-- ------------------------------------------------------------------------------
create trigger trg_countries_updated_at before update on public.countries for each row execute function public.set_updated_at();
create trigger trg_country_settings_updated_at before update on public.country_settings for each row execute function public.set_updated_at();
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_admin_accounts_updated_at before update on public.admin_accounts for each row execute function public.set_updated_at();
create trigger trg_properties_updated_at before update on public.properties for each row execute function public.set_updated_at();
create trigger trg_property_listings_updated_at before update on public.property_listings for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 8. Mandatory Row Level Security (RLS) on Every Exposed Table
-- ------------------------------------------------------------------------------
alter table public.countries enable row level security;
alter table public.country_settings enable row level security;
alter table public.country_currency_settings enable row level security;
alter table public.country_address_formats enable row level security;
alter table public.country_tax_and_fee_settings enable row level security;
alter table public.country_payment_settings enable row level security;
alter table public.country_compliance_settings enable row level security;
alter table public.regions_and_states enable row level security;
alter table public.cities enable row level security;
alter table public.localities enable row level security;
alter table public.country_property_types enable row level security;
alter table public.country_document_types enable row level security;
alter table public.country_verification_rules enable row level security;
alter table public.country_registry_integrations enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_roles enable row level security;
alter table public.admin_accounts enable row level security;
alter table public.mfa_methods enable row level security;
alter table public.mfa_challenges enable row level security;
alter table public.recovery_codes enable row level security;
alter table public.user_sessions enable row level security;
alter table public.otp_challenges enable row level security;
alter table public.admin_access_audit_logs enable row level security;
alter table public.properties enable row level security;
alter table public.property_listings enable row level security;
alter table public.listing_status_history enable row level security;
alter table public.favourites enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.security_events enable row level security;
alter table public.system_settings enable row level security;

-- Helper predicates for RLS policies
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.has_active_role(target_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where p.auth_user_id = auth.uid()
      and ur.role_code = target_role
      and ur.is_active = true
  );
$$;

-- Countries & Cities: Public may ONLY read enabled countries and their active cities
create policy "Public read enabled countries only"
  on public.countries for select
  using (is_enabled = true and launch_status = 'ENABLED');

create policy "Super admin read all countries"
  on public.countries for select
  using (public.has_active_role('SUPER_ADMIN'));

create policy "Public read active cities in enabled countries"
  on public.cities for select
  using (
    is_active = true
    and exists (
      select 1 from public.countries c
      where c.code = cities.country_code and c.is_enabled = true and c.launch_status = 'ENABLED'
    )
  );

create policy "Public read states in enabled countries"
  on public.regions_and_states for select
  using (
    exists (
      select 1 from public.countries c
      where c.code = regions_and_states.country_code and c.is_enabled = true and c.launch_status = 'ENABLED'
    )
  );

create policy "Public read property types in enabled countries"
  on public.country_property_types for select
  using (
    is_active = true
    and exists (
      select 1 from public.countries c
      where c.code = country_property_types.country_code and c.is_enabled = true and c.launch_status = 'ENABLED'
    )
  );

-- Profiles: Users read/update only their own profile; Admins/Super Admins can read
create policy "Users read own profile"
  on public.profiles for select
  using (auth_user_id = auth.uid() or public.has_active_role('ADMIN') or public.has_active_role('SUPER_ADMIN'));

create policy "Users update own profile safely"
  on public.profiles for update
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

-- Privileged tables (admin_accounts, mfa_methods, mfa_challenges, recovery_codes, otp_challenges, admin_access_audit_logs, security_events, system_settings):
-- ZERO direct anon/authenticated browser access; accessed exclusively via server-side service role after MFA & RBAC enforcement.
create policy "Super admin read admin audit logs"
  on public.admin_access_audit_logs for select
  using (public.has_active_role('SUPER_ADMIN'));

-- Option C Publication Gate on property_listings
create policy "Public read ONLY published listings in enabled countries"
  on public.property_listings for select
  using (
    status = 'PUBLISHED'
    and (expires_at is null or expires_at > now())
    and exists (
      select 1 from public.countries c
      where c.code = property_listings.country_code
        and c.is_enabled = true
        and c.launch_status = 'ENABLED'
    )
  );

create policy "Creators and owners read own drafts and pending listings"
  on public.property_listings for select
  using (
    creator_id = public.current_profile_id()
    or owner_id = public.current_profile_id()
    or public.has_active_role('ADMIN')
    or public.has_active_role('SUPER_ADMIN')
  );

create policy "Owners create private drafts in enabled countries only"
  on public.property_listings for insert
  with check (
    creator_id = public.current_profile_id()
    and status = 'DRAFT'
    and exists (
      select 1 from public.countries c
      where c.code = property_listings.country_code
        and c.is_enabled = true
        and c.launch_status = 'ENABLED'
    )
  );

-- Favourites, Credit Transactions, Notifications: Strict owner-only RLS
create policy "Users manage own favourites"
  on public.favourites for all
  using (user_id = public.current_profile_id())
  with check (user_id = public.current_profile_id());

create policy "Users read own credit transactions"
  on public.credit_transactions for select
  using (user_id = public.current_profile_id());

create policy "Users read and update own notifications"
  on public.notifications for select
  using (user_id = public.current_profile_id());

create policy "Users mark own notifications read"
  on public.notifications for update
  using (user_id = public.current_profile_id())
  with check (user_id = public.current_profile_id());
