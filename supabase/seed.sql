-- ==============================================================================
-- ARISE GLOBAL PROPERTIES — Phase 1 Launch Seed
-- Enforces INDIA-ONLY launch: IN is ENABLED; all other countries are DISABLED.
-- ==============================================================================

-- 1. Roles
insert into public.roles (code, name, description, is_privileged) values
  ('SUPER_ADMIN', 'Super Administrator', 'Full platform control, country activation, privileged role & security management (mandatory MFA + critical re-auth).', true),
  ('ADMIN', 'Administrator', 'Operational platform administration, verification case assignment, listing approvals, and user management (mandatory MFA).', true),
  ('VERIFICATION_OFFICER', 'Property Verification Officer', 'Reviews assigned identity, ownership, and representative authorisation cases without self-approval.', true),
  ('LEGAL_REVIEWER', 'Legal Reviewer', 'Reviews escalated Indian title disputes, inheritance, POA, and complex legal instruments.', true),
  ('OWNER', 'Property Owner', 'Creates and manages listings, submits ownership evidence, and authorises representatives.', false),
  ('BUYER_TENANT', 'Buyer or Tenant', 'Discovers approved listings, unlocks owner contacts, schedules visits, and negotiates offers.', false),
  ('REPRESENTATIVE', 'Agent / Broker / Representative', 'Acts under property-specific owner-confirmed scoped permissions.', false)
on conflict (code) do update set
  name = excluded.name,
  description = excluded.description,
  is_privileged = excluded.is_privileged;

-- 2. Role Permissions
insert into public.role_permissions (role_code, permission_code, description) values
  ('SUPER_ADMIN', 'platform.countries.activate', 'Enable or disable operating countries after compliance review and MFA re-auth'),
  ('SUPER_ADMIN', 'platform.admins.manage', 'Create, suspend, and revoke Administrator accounts'),
  ('SUPER_ADMIN', 'platform.security.manage', 'Manage emergency controls, key rotation, and security policies'),
  ('SUPER_ADMIN', 'platform.audit.read_all', 'Read immutable admin access and platform audit logs'),
  ('SUPER_ADMIN', 'platform.settings.write', 'Configure global platform and payment settings'),
  ('ADMIN', 'listings.review', 'Review verification cases and approve or reject publication'),
  ('ADMIN', 'users.manage', 'Suspend or restore non-super-admin users and assign verification officers'),
  ('ADMIN', 'complaints.manage', 'Handle listing reports and operational complaints'),
  ('ADMIN', 'credits.manage', 'Manage platform credits and operational reports'),
  ('VERIFICATION_OFFICER', 'cases.read_assigned', 'Read only assigned verification cases'),
  ('VERIFICATION_OFFICER', 'cases.recommend', 'Record findings, request documents, and escalate complex cases'),
  ('LEGAL_REVIEWER', 'cases.legal_review', 'Review escalated title, POA, and inheritance cases'),
  ('OWNER', 'listings.create_draft', 'Create private drafts and submit for verification'),
  ('OWNER', 'representatives.authorise', 'Grant and revoke scoped property-specific representative permissions'),
  ('BUYER_TENANT', 'listings.discover_published', 'Search and view published listings in enabled countries'),
  ('BUYER_TENANT', 'marketplace.engage', 'Save favourites, unlock contacts, schedule visits, and submit offers'),
  ('REPRESENTATIVE', 'listings.act_within_scope', 'Perform only explicitly granted property-specific actions')
on conflict (role_code, permission_code) do nothing;

-- 3. Countries — ONLY India ('IN') is enabled at launch!
insert into public.countries (code, name, flag, dial_code, currency_code, currency_symbol, is_enabled, launch_status, activated_at) values
  ('IN', 'India', '🇮🇳', '+91', 'INR', '₹', true, 'ENABLED', now()),
  ('AE', 'United Arab Emirates', '🇦🇪', '+971', 'AED', 'د.إ', false, 'DISABLED', null),
  ('US', 'United States', '🇺🇸', '+1', 'USD', '$', false, 'DISABLED', null),
  ('GB', 'United Kingdom', '🇬🇧', '+44', 'GBP', '£', false, 'DISABLED', null),
  ('SG', 'Singapore', '🇸🇬', '+65', 'SGD', 'S$', false, 'DISABLED', null),
  ('CA', 'Canada', '🇨🇦', '+1', 'CAD', 'C$', false, 'DISABLED', null),
  ('AU', 'Australia', '🇦🇺', '+61', 'AUD', 'A$', false, 'DISABLED', null),
  ('DE', 'Germany', '🇩🇪', '+49', 'EUR', '€', false, 'DISABLED', null)
on conflict (code) do update set
  name = excluded.name,
  flag = excluded.flag,
  dial_code = excluded.dial_code,
  currency_code = excluded.currency_code,
  currency_symbol = excluded.currency_symbol;

insert into public.country_settings (
  country_code, legal_framework_approved, verification_process_approved, identity_rules_approved,
  document_rules_approved, registry_integrations_approved, address_format_approved,
  currency_approved, payment_providers_approved, tax_rules_approved,
  agreement_rules_approved, privacy_rules_approved, local_support_ready, super_admin_notes
) values
  ('IN', true, true, true, true, true, true, true, true, true, true, true, true, 'Primary launch market: India only.'),
  ('AE', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.'),
  ('US', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.'),
  ('GB', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.'),
  ('SG', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.'),
  ('CA', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.'),
  ('AU', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.'),
  ('DE', false, false, false, false, false, false, false, false, false, false, false, false, 'Disabled at launch.')
on conflict (country_code) do nothing;

insert into public.country_currency_settings (country_code, currency_code, currency_symbol, decimal_places, numbering_system) values
  ('IN', 'INR', '₹', 0, 'INDIAN')
on conflict (country_code) do nothing;

insert into public.country_address_formats (country_code, postal_code_label, postal_code_regex, requires_district, requires_locality) values
  ('IN', 'PIN Code', '^[1-9][0-9]{5}$', true, true)
on conflict (country_code) do nothing;

insert into public.country_compliance_settings (country_code, data_protection_law, rera_applicable, privacy_policy_version) values
  ('IN', 'DPDP Act, 2023', true, '2026.1')
on conflict (country_code) do nothing;

-- 4. Indian Cities (Launch Cities)
insert into public.cities (id, country_code, name, region_label, lat, lng, is_popular, is_active) values
  ('in-bengaluru', 'IN', 'Bengaluru', 'Karnataka', 12.9716, 77.5946, true, true),
  ('in-mumbai', 'IN', 'Mumbai', 'Maharashtra', 19.0760, 72.8777, true, true),
  ('in-delhi-ncr', 'IN', 'Delhi NCR', 'Delhi / Gurugram / Noida', 28.6139, 77.2090, true, true),
  ('in-hyderabad', 'IN', 'Hyderabad', 'Telangana', 17.3850, 78.4867, true, true),
  ('in-pune', 'IN', 'Pune', 'Maharashtra', 18.5204, 73.8567, false, true),
  ('in-chennai', 'IN', 'Chennai', 'Tamil Nadu', 13.0827, 80.2707, false, true),
  ('in-kochi', 'IN', 'Kochi', 'Kerala', 9.9312, 76.2673, false, true)
on conflict (id) do update set
  name = excluded.name,
  region_label = excluded.region_label,
  lat = excluded.lat,
  lng = excluded.lng,
  is_popular = excluded.is_popular,
  is_active = excluded.is_active;

-- 5. India Property Categories & Types
insert into public.country_property_types (country_code, category, code, label) values
  ('IN', 'RESIDENTIAL', 'APARTMENT_FLAT', 'Apartment / Flat'),
  ('IN', 'RESIDENTIAL', 'INDEPENDENT_HOUSE', 'Independent House'),
  ('IN', 'RESIDENTIAL', 'VILLA', 'Villa'),
  ('IN', 'RESIDENTIAL', 'RESIDENTIAL_PLOT', 'Residential Plot'),
  ('IN', 'RESIDENTIAL', 'RESIDENTIAL_LAND', 'Residential Land'),
  ('IN', 'RESIDENTIAL', 'SHARED_ACCOMMODATION', 'Shared Accommodation'),
  ('IN', 'RESIDENTIAL', 'PG_COLIVING', 'PG / Co-living'),
  ('IN', 'COMMERCIAL', 'OFFICE_SPACE', 'Office Space'),
  ('IN', 'COMMERCIAL', 'RETAIL_SHOP', 'Retail Shop'),
  ('IN', 'COMMERCIAL', 'SHOWROOM', 'Showroom'),
  ('IN', 'COMMERCIAL', 'COMMERCIAL_BUILDING', 'Commercial Building'),
  ('IN', 'COMMERCIAL', 'COWORKING_SPACE', 'Coworking Space'),
  ('IN', 'COMMERCIAL', 'COMMERCIAL_LAND', 'Commercial Land'),
  ('IN', 'COMMERCIAL', 'RESTAURANT_HOSPITALITY', 'Restaurant & Hospitality'),
  ('IN', 'INDUSTRIAL', 'WAREHOUSE', 'Warehouse'),
  ('IN', 'INDUSTRIAL', 'FACTORY', 'Factory'),
  ('IN', 'INDUSTRIAL', 'MANUFACTURING_UNIT', 'Manufacturing Unit'),
  ('IN', 'INDUSTRIAL', 'INDUSTRIAL_SHED', 'Industrial Shed'),
  ('IN', 'INDUSTRIAL', 'INDUSTRIAL_LAND', 'Industrial Land'),
  ('IN', 'INDUSTRIAL', 'LOGISTICS_FACILITY', 'Logistics & Distribution Facility'),
  ('IN', 'LAND', 'AGRICULTURAL_NON_AGRI_LAND', 'Land / Plot Parcel')
on conflict (country_code, code) do nothing;
