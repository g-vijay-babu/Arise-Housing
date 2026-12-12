// ==============================================================================
// ARISE GLOBAL PROPERTIES — Shared Domain Types & Contracts (Phase 1)
// ==============================================================================

export type RoleCode =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "VERIFICATION_OFFICER"
  | "LEGAL_REVIEWER"
  | "OWNER"
  | "BUYER_TENANT"
  | "REPRESENTATIVE";

export type PortalScope = "PUBLIC" | "ADMIN" | "SUPER_ADMIN";
export type AdminPortalType = "ADMIN" | "SUPER_ADMIN";
export type MfaMethodType = "TOTP" | "WEBAUTHN" | "EMAIL_OTP_FALLBACK" | "SMS_OTP_FALLBACK";
export type MfaLevel = "NONE" | "OTP" | "TOTP" | "WEBAUTHN" | "RECOVERY_CODE";

export type PropertyCategory = "RESIDENTIAL" | "COMMERCIAL" | "INDUSTRIAL" | "LAND";
export type ListingPurpose = "SALE" | "RENT";

export type ListingStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "AUTOMATED_CHECKS_PENDING"
  | "VERIFICATION_PENDING"
  | "ADDITIONAL_DOCUMENTS_REQUIRED"
  | "LEGAL_REVIEW_REQUIRED"
  | "ADMIN_APPROVAL_PENDING"
  | "APPROVED"
  | "PUBLISHED"
  | "REJECTED"
  | "SUSPENDED"
  | "EXPIRED"
  | "SOLD"
  | "RENTED"
  | "WITHDRAWN";

export type LaunchStatus = "DISABLED" | "PENDING_COMPLIANCE" | "ENABLED";

export interface CityConfig {
  id: string;
  countryCode: string;
  name: string;
  regionLabel: string;
  lat: number;
  lng: number;
  popular?: boolean;
  isActive: boolean;
}

export interface CountryComplianceChecklist {
  legalFrameworkApproved: boolean;
  verificationProcessApproved: boolean;
  identityRulesApproved: boolean;
  documentRulesApproved: boolean;
  registryIntegrationsApproved: boolean;
  addressFormatApproved: boolean;
  currencyApproved: boolean;
  paymentProvidersApproved: boolean;
  taxRulesApproved: boolean;
  agreementRulesApproved: boolean;
  privacyRulesApproved: boolean;
  localSupportReady: boolean;
}

export interface CountryConfig {
  code: string;
  name: string;
  flag: string;
  dialCode: string;
  currencyCode: string;
  currencySymbol: string;
  isEnabled: boolean;
  launchStatus: LaunchStatus;
  activatedBy?: string | null;
  activatedAt?: string | null;
  complianceChecklist: CountryComplianceChecklist;
  cities: CityConfig[];
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  activeUserType: "OWNER" | "TENANT_BUYER";
  roles: RoleCode[];
  countryCode: string;
  countryName: string;
  cityId: string;
  cityName: string;
  contactCredits: number;
  verifiedChannels: string[];
  wishlistIds: string[];
  unlockedListingIds: string[];
  status: "ACTIVE" | "SUSPENDED" | "LOCKED" | "DELETED";
  createdAt: string;
}

export interface UserSessionRecord {
  id: string;
  userId: string;
  portalScope: PortalScope;
  mfaVerifiedAt: string | null;
  mfaLevel: MfaLevel;
  reauthVerifiedAt: string | null;
  ipHash: string | null;
  userAgent: string | null;
  expiresAt: string;
  revokedAt: string | null;
  revocationReason: string | null;
  createdAt: string;
}

export interface AdminAccountRecord {
  userId: string;
  portalType: AdminPortalType;
  passwordHash: string;
  mustReauthForCritical: boolean;
  bootstrapLocked: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  lastLoginAt: string | null;
}

export interface MfaMethodRecord {
  id: string;
  userId: string;
  methodType: MfaMethodType;
  label: string;
  secretCiphertext: string | null;
  secretKeyVersion: string | null;
  credentialId: string | null;
  publicKeyBase64: string | null;
  counter: number;
  transports: string[];
  verifiedAt: string | null;
  isPrimary: boolean;
  revokedAt: string | null;
}

export interface MfaChallengeRecord {
  id: string;
  userId: string;
  portalType: AdminPortalType;
  challengeType: "TOTP" | "WEBAUTHN" | "EMAIL_OTP" | "SMS_OTP" | "RECOVERY_CODE";
  otpHash: string | null;
  salt: string | null;
  webauthnChallenge: string | null;
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  consumedAt: string | null;
  invalidatedAt: string | null;
  createdAt: string;
}

export interface RecoveryCodeRecord {
  id: string;
  userId: string;
  codeHash: string;
  salt: string;
  usedAt: string | null;
}

export type MediaType = "IMAGE" | "FLOOR_PLAN" | "VIDEO" | "DOCUMENT_PREVIEW";
export type MediaVisibility = "PRIVATE_DRAFT" | "PUBLIC_LISTING";

export interface ResidentialPropertyDetails {
  bhkConfig: string;
  balconies: number;
  floorNumber: number | null;
  totalFloors: number | null;
  facing: string;
  parkingSlots: number;
  ageOfProperty: string;
  preferredTenants: string;
  reraId: string;
}

export interface CommercialPropertyDetails {
  carpetAreaSqft: number | null;
  superBuiltupSqft: number | null;
  workstations: number | null;
  cabins: number | null;
  meetingRooms: number | null;
  washrooms: number;
  pantryAvailable: boolean;
  powerBackupKva: number | null;
  floorNumber: number | null;
  totalFloors: number | null;
  fireNoc: boolean;
  occupancyCertificate: boolean;
  lockInMonths: number | null;
  leaseTermYears: number | null;
}

export interface IndustrialPropertyDetails {
  plotAreaSqft: number | null;
  builtupAreaSqft: number | null;
  clearHeightFt: number | null;
  powerLoadKw: number | null;
  loadingDocks: number;
  floorLoadKgSqm: number | null;
  craneProvision: boolean;
  effluentTreatmentPlant: boolean;
  pollutionBoardNoc: boolean;
  roadWidthFt: number | null;
  zoningClassification: string;
}

export interface LandPropertyDetails {
  plotAreaSqft: number;
  areaUnit: "SQFT" | "SQYD" | "ACRES" | "HECTARES" | "GUNTHA" | "CENT";
  dimensionsFt: string;
  roadWidthFt: number | null;
  openSides: number;
  boundaryWall: boolean;
  landUseZone: "RESIDENTIAL_ZONE" | "COMMERCIAL_ZONE" | "INDUSTRIAL_ZONE" | "AGRICULTURAL" | "MIXED_USE";
  conversionStatus: "NA_CONVERTED" | "AGRICULTURAL" | "IN_PROCESS" | "FREEHOLD_URBAN";
  fsiFar: number | null;
  cornerPlot: boolean;
  waterConnection: boolean;
  electricityConnection: boolean;
}

export interface PropertyMediaRecord {
  id: string;
  listingId: string;
  uploaderId: string;
  storageBucket: string;
  storagePath: string;
  mediaType: MediaType;
  mimeType: string;
  byteSize: number;
  fileName: string;
  caption: string;
  sortOrder: number;
  isCover: boolean;
  visibility: MediaVisibility;
  checksumSha256: string;
  createdAt: string;
}

export interface SignedPropertyMediaItem extends PropertyMediaRecord {
  signedUrl: string;
  signedUrlExpiresAt: string;
}

export interface PropertyListingRecord {
  id: string;
  referenceNo: string;
  countryCode: string;
  cityId: string;
  cityName: string;
  neighborhood: string;
  category: PropertyCategory;
  propertyTypeCode: string;
  listingType: ListingPurpose;
  status: ListingStatus;
  title: string;
  description: string;
  highlights: string[];
  price: number;
  currencyCode: string;
  currencySymbol: string;
  priceSuffix: string;
  bedrooms: number | null;
  bathrooms: number | null;
  areaSqft: number;
  furnished: string;
  amenities: string[];
  creatorId: string;
  ownerId: string;
  ownerName: string;
  identityVerified: boolean;
  documentAuthenticityChecked: boolean;
  ownershipAuthorityVerified: boolean;
  verified: boolean;
  accent: string;
  expiresAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt?: string;
  rejectionReason?: string | null;
  coverMediaId?: string | null;
  residentialDetails?: ResidentialPropertyDetails | null;
  commercialDetails?: CommercialPropertyDetails | null;
  industrialDetails?: IndustrialPropertyDetails | null;
  landDetails?: LandPropertyDetails | null;
}

export interface AdminAccessAuditEvent {
  id: string;
  actorUserId: string | null;
  portalType: AdminPortalType;
  eventType: string;
  outcome: "SUCCESS" | "FAILURE" | "BLOCKED";
  reason: string | null;
  targetUserId: string | null;
  ipHash: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface SecurityEventRecord {
  id: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  eventType: string;
  actorUserId: string | null;
  ipHash: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}
