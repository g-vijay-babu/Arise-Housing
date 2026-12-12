import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  createSalt,
  generateOtpCode,
  generateRecoveryCodes,
  hashOtp,
  hashRecoveryCode,
  OTP_TTL_MS,
  verifyOtpHash,
  verifyRecoveryCodeHash,
} from "@/lib/crypto/otp";
import { decryptWithEnvelope, encryptWithEnvelope } from "@/lib/crypto/envelope";
import { hashPasswordArgon2id, verifyPasswordArgon2id } from "@/lib/crypto/password";
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from "@/lib/mfa/totp";
import { INITIAL_COUNTRIES } from "@/modules/countries/catalog";
import { isComplianceChecklistComplete, isCountryPubliclyEnabled } from "@/modules/countries/service";
import { INDIA_LAUNCH_LISTINGS } from "@/modules/listings/seed-india";
import { resetPrivateMediaBytesForTest } from "@/lib/storage/media-storage";
import type {
  AdminAccessAuditEvent,
  AdminAccountRecord,
  AdminPortalType,
  CommercialPropertyDetails,
  CountryComplianceChecklist,
  CountryConfig,
  IndustrialPropertyDetails,
  LandPropertyDetails,
  ListingStatus,
  MfaChallengeRecord,
  MfaLevel,
  MfaMethodRecord,
  PortalScope,
  PropertyCategory,
  PropertyListingRecord,
  PropertyMediaRecord,
  PublicUser,
  RecoveryCodeRecord,
  ResidentialPropertyDetails,
  RoleCode,
  SecurityEventRecord,
  UserSessionRecord,
} from "@/types/domain";

export interface InternalUserRecord extends PublicUser {
  roles: RoleCode[];
  suspendedAt?: string | null;
}

export interface PublicOtpChallengeRecord {
  id: string;
  identifier: string;
  channel: "phone" | "gmail" | "email";
  userType: "OWNER" | "TENANT_BUYER";
  mode: "signup" | "login";
  fullName: string | null;
  countryCode: string;
  cityId: string;
  otpHash: string;
  salt: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  createdAt: string;
  consumedAt: string | null;
  invalidatedAt: string | null;
}

export interface VisitRecord {
  id: string;
  userId: string;
  listingId: string;
  listingTitle: string;
  date: string;
  timeSlot: string;
  visitType: "IN_PERSON" | "VIDEO_TOUR";
  notes: string;
  status: "CONFIRMED" | "CANCELLED" | "COMPLETED";
  createdAt: string;
}

export interface AgreementRecord {
  id: string;
  userId: string;
  listingId: string;
  listingTitle: string;
  ownerName: string;
  agreementType: "RENT" | "SALE";
  moveInDate: string;
  durationMonths: number;
  notes: string;
  status: "DRAFT_READY";
  legalExecutionNotice: string;
  createdAt: string;
}

export interface ListingMessageRecord {
  id: string;
  senderRole: "BUYER" | "OWNER_VERIFIED";
  senderName: string;
  text: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  category: string;
  read: boolean;
  createdAt: string;
}

export interface CreditTransactionRecord {
  id: string;
  userId: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  referenceId: string | null;
  createdAt: string;
}

interface PlatformState {
  countries: CountryConfig[];
  users: InternalUserRecord[];
  adminAccounts: Map<string, AdminAccountRecord>;
  mfaMethods: MfaMethodRecord[];
  totpLastUsedStep: Map<string, number>;
  mfaChallenges: MfaChallengeRecord[];
  recoveryCodes: RecoveryCodeRecord[];
  sessions: Map<string, UserSessionRecord>;
  publicOtpChallenges: PublicOtpChallengeRecord[];
  listings: PropertyListingRecord[];
  propertyMedia: PropertyMediaRecord[];
  wishlists: Map<string, string[]>;
  unlockedContacts: Map<string, string[]>;
  messages: Map<string, ListingMessageRecord[]>;
  visits: VisitRecord[];
  agreements: AgreementRecord[];
  notifications: Map<string, NotificationRecord[]>;
  creditTransactions: CreditTransactionRecord[];
  adminAccessAuditLogs: AdminAccessAuditEvent[];
  securityEvents: SecurityEventRecord[];
  bootstrapLocked: boolean;
}

function createInitialState(): PlatformState {
  return {
    countries: structuredClone(INITIAL_COUNTRIES),
    users: [],
    adminAccounts: new Map(),
    mfaMethods: [],
    totpLastUsedStep: new Map(),
    mfaChallenges: [],
    recoveryCodes: [],
    sessions: new Map(),
    publicOtpChallenges: [],
    listings: structuredClone(INDIA_LAUNCH_LISTINGS),
    propertyMedia: [],
    wishlists: new Map(),
    unlockedContacts: new Map(),
    messages: new Map(),
    visits: [],
    agreements: [],
    notifications: new Map(),
    creditTransactions: [],
    adminAccessAuditLogs: [],
    securityEvents: [],
    bootstrapLocked: false,
  };
}

const globalForStore = globalThis as unknown as {
  __arisePlatformState?: PlatformState;
  __ariseDisableDiskPersistence?: boolean;
  __ariseLoadedMtimeMs?: number;
};

function getStoreFilePath(): string {
  return process.env.ARISE_DATA_FILE || path.join(process.cwd(), "data", "platform-state.json");
}

function isDiskPersistenceEnabled(): boolean {
  if (process.env.ARISE_DISABLE_DISK_PERSISTENCE === "true") return false;
  if (process.env.ARISE_DATA_FILE) return true;
  if (globalForStore.__ariseDisableDiskPersistence) return false;
  if (process.argv.some((arg) => arg.includes("--test") || arg.endsWith(".test.ts"))) {
    return false;
  }
  return true;
}

function serializeState(s: PlatformState): string {
  return JSON.stringify(
    {
      countries: s.countries,
      users: s.users,
      adminAccounts: Array.from(s.adminAccounts.entries()),
      mfaMethods: s.mfaMethods,
      totpLastUsedStep: Array.from(s.totpLastUsedStep.entries()),
      mfaChallenges: s.mfaChallenges,
      recoveryCodes: s.recoveryCodes,
      sessions: Array.from(s.sessions.entries()),
      publicOtpChallenges: s.publicOtpChallenges,
      listings: s.listings,
      propertyMedia: s.propertyMedia,
      wishlists: Array.from(s.wishlists.entries()),
      unlockedContacts: Array.from(s.unlockedContacts.entries()),
      messages: Array.from(s.messages.entries()),
      visits: s.visits,
      agreements: s.agreements,
      notifications: Array.from(s.notifications.entries()),
      creditTransactions: s.creditTransactions,
      adminAccessAuditLogs: s.adminAccessAuditLogs,
      securityEvents: s.securityEvents,
      bootstrapLocked: s.bootstrapLocked,
    },
    null,
    2
  );
}

function deserializeState(raw: unknown): PlatformState {
  const base = createInitialState();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  return {
    countries: Array.isArray(obj.countries) ? (obj.countries as CountryConfig[]) : base.countries,
    users: Array.isArray(obj.users) ? (obj.users as InternalUserRecord[]) : base.users,
    adminAccounts: Array.isArray(obj.adminAccounts)
      ? new Map(obj.adminAccounts as Array<[string, AdminAccountRecord]>)
      : base.adminAccounts,
    mfaMethods: Array.isArray(obj.mfaMethods) ? (obj.mfaMethods as MfaMethodRecord[]) : base.mfaMethods,
    totpLastUsedStep: Array.isArray(obj.totpLastUsedStep)
      ? new Map(obj.totpLastUsedStep as Array<[string, number]>)
      : base.totpLastUsedStep,
    mfaChallenges: Array.isArray(obj.mfaChallenges)
      ? (obj.mfaChallenges as MfaChallengeRecord[])
      : base.mfaChallenges,
    recoveryCodes: Array.isArray(obj.recoveryCodes)
      ? (obj.recoveryCodes as RecoveryCodeRecord[])
      : base.recoveryCodes,
    sessions: Array.isArray(obj.sessions)
      ? new Map(obj.sessions as Array<[string, UserSessionRecord]>)
      : base.sessions,
    publicOtpChallenges: Array.isArray(obj.publicOtpChallenges)
      ? (obj.publicOtpChallenges as PublicOtpChallengeRecord[])
      : base.publicOtpChallenges,
    listings: Array.isArray(obj.listings)
      ? (obj.listings as PropertyListingRecord[])
      : base.listings,
    propertyMedia: Array.isArray(obj.propertyMedia)
      ? (obj.propertyMedia as PropertyMediaRecord[])
      : base.propertyMedia,
    wishlists: Array.isArray(obj.wishlists)
      ? new Map(obj.wishlists as Array<[string, string[]]>)
      : base.wishlists,
    unlockedContacts: Array.isArray(obj.unlockedContacts)
      ? new Map(obj.unlockedContacts as Array<[string, string[]]>)
      : base.unlockedContacts,
    messages: Array.isArray(obj.messages)
      ? new Map(obj.messages as Array<[string, ListingMessageRecord[]]>)
      : base.messages,
    visits: Array.isArray(obj.visits) ? (obj.visits as VisitRecord[]) : base.visits,
    agreements: Array.isArray(obj.agreements) ? (obj.agreements as AgreementRecord[]) : base.agreements,
    notifications: Array.isArray(obj.notifications)
      ? new Map(obj.notifications as Array<[string, NotificationRecord[]]>)
      : base.notifications,
    creditTransactions: Array.isArray(obj.creditTransactions)
      ? (obj.creditTransactions as CreditTransactionRecord[])
      : base.creditTransactions,
    adminAccessAuditLogs: Array.isArray(obj.adminAccessAuditLogs)
      ? (obj.adminAccessAuditLogs as AdminAccessAuditEvent[])
      : base.adminAccessAuditLogs,
    securityEvents: Array.isArray(obj.securityEvents)
      ? (obj.securityEvents as SecurityEventRecord[])
      : base.securityEvents,
    bootstrapLocked: typeof obj.bootstrapLocked === "boolean" ? obj.bootstrapLocked : base.bootstrapLocked,
  };
}

function persistState(): void {
  if (!isDiskPersistenceEnabled() || !globalForStore.__arisePlatformState) return;
  const filePath = getStoreFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const json = serializeState(globalForStore.__arisePlatformState);
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmpPath, json, "utf8");
    fs.renameSync(tmpPath, filePath);
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    fs.writeFileSync(filePath, json, "utf8");
  }
  try {
    globalForStore.__ariseLoadedMtimeMs = fs.statSync(filePath).mtimeMs;
  } catch {
    // ignore stat error
  }
}

function getState(): PlatformState {
  if (isDiskPersistenceEnabled()) {
    const filePath = getStoreFilePath();
    try {
      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        if (!globalForStore.__arisePlatformState || stat.mtimeMs > (globalForStore.__ariseLoadedMtimeMs ?? 0)) {
          const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
          globalForStore.__arisePlatformState = deserializeState(raw);
          globalForStore.__ariseLoadedMtimeMs = stat.mtimeMs;
        }
        return globalForStore.__arisePlatformState;
      }
    } catch {
      // Fall back to fresh initial state if file cannot be read
    }
    if (!globalForStore.__arisePlatformState) {
      globalForStore.__arisePlatformState = createInitialState();
      persistState();
    }
    return globalForStore.__arisePlatformState;
  }

  if (!globalForStore.__arisePlatformState) {
    globalForStore.__arisePlatformState = createInitialState();
  }
  return globalForStore.__arisePlatformState;
}

export function resetPlatformStoreForTest(): void {
  if (!process.env.ARISE_DATA_FILE) {
    globalForStore.__ariseDisableDiskPersistence = true;
  }
  globalForStore.__ariseLoadedMtimeMs = 0;
  globalForStore.__arisePlatformState = createInitialState();
  resetPrivateMediaBytesForTest();
  if (process.env.ARISE_DATA_FILE && isDiskPersistenceEnabled()) {
    persistState();
  }
}

function toPublicUser(user: InternalUserRecord): PublicUser {
  const s = getState();
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    activeUserType: user.activeUserType,
    roles: [...user.roles],
    countryCode: user.countryCode,
    countryName: user.countryName,
    cityId: user.cityId,
    cityName: user.cityName,
    contactCredits: user.contactCredits,
    verifiedChannels: [...user.verifiedChannels],
    wishlistIds: [...(s.wishlists.get(user.id) ?? [])],
    unlockedListingIds: [...(s.unlockedContacts.get(user.id) ?? [])],
    status: user.status,
    createdAt: user.createdAt,
  };
}

function pushNotification(userId: string, title: string, body: string, category = "SYSTEM"): void {
  const s = getState();
  const list = s.notifications.get(userId) ?? [];
  const next: NotificationRecord = {
    id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
    title,
    body,
    category,
    read: false,
    createdAt: new Date().toISOString(),
  };
  s.notifications.set(userId, [next, ...list].slice(0, 50));
}

function logAdminAudit(event: Omit<AdminAccessAuditEvent, "id" | "createdAt">): void {
  const s = getState();
  s.adminAccessAuditLogs.unshift({
    ...event,
    id: `aud_${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  });
}

function recordSecurityEvent(event: Omit<SecurityEventRecord, "id" | "createdAt">): void {
  const s = getState();
  s.securityEvents.unshift({
    ...event,
    id: `sec_${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  });
}

// ------------------------------------------------------------------------------
// Countries & Launch Lock
// ------------------------------------------------------------------------------
export function listAllCountries(): CountryConfig[] {
  return structuredClone(getState().countries);
}

export function activateCountryBySuperAdmin(params: {
  actorUserId: string;
  countryCode: string;
  checklist: CountryComplianceChecklist;
}): { ok: true; country: CountryConfig } | { ok: false; status: number; error: string } {
  const s = getState();
  const code = params.countryCode.trim().toUpperCase();
  const country = s.countries.find((c) => c.code === code);
  if (!country) {
    return { ok: false, status: 404, error: "Country not found." };
  }
  if (!isComplianceChecklistComplete(params.checklist)) {
    return {
      ok: false,
      status: 400,
      error: "All 12 compliance, regulatory, verification, payment, and local-support checks must be approved before activating a country.",
    };
  }
  country.complianceChecklist = { ...params.checklist };
  country.isEnabled = true;
  country.launchStatus = "ENABLED";
  country.activatedBy = params.actorUserId;
  country.activatedAt = new Date().toISOString();
  country.cities = country.cities.map((ct) => ({ ...ct, isActive: true }));

  logAdminAudit({
    actorUserId: params.actorUserId,
    portalType: "SUPER_ADMIN",
    eventType: "COUNTRY_ACTIVATED",
    outcome: "SUCCESS",
    reason: `Enabled country ${code}`,
    targetUserId: null,
    ipHash: null,
    userAgent: null,
    metadata: { countryCode: code },
  });
  persistState();

  return { ok: true, country: structuredClone(country) };
}

// ------------------------------------------------------------------------------
// Sessions & Revocation
// ------------------------------------------------------------------------------
export function createUserSession(params: {
  userId: string;
  portalScope: PortalScope;
  mfaVerifiedAt: string | null;
  mfaLevel: MfaLevel;
  reauthVerifiedAt: string | null;
  expiresAt: string;
  ipHash: string | null;
  userAgent: string | null;
}): UserSessionRecord {
  const s = getState();
  const session: UserSessionRecord = {
    id: `ses_${crypto.randomUUID()}`,
    userId: params.userId,
    portalScope: params.portalScope,
    mfaVerifiedAt: params.mfaVerifiedAt,
    mfaLevel: params.mfaLevel,
    reauthVerifiedAt: params.reauthVerifiedAt,
    ipHash: params.ipHash,
    userAgent: params.userAgent,
    expiresAt: params.expiresAt,
    revokedAt: null,
    revocationReason: null,
    createdAt: new Date().toISOString(),
  };
  s.sessions.set(session.id, session);
  persistState();
  return session;
}

export function updateUserSession(
  sessionId: string,
  patch: { expiresAt?: string; reauthVerifiedAt?: string | null }
): UserSessionRecord | null {
  const session = getState().sessions.get(sessionId);
  if (!session) return null;
  if (patch.expiresAt !== undefined) session.expiresAt = patch.expiresAt;
  if (patch.reauthVerifiedAt !== undefined) session.reauthVerifiedAt = patch.reauthVerifiedAt;
  persistState();
  return session;
}

export function getSessionRecord(sessionId: string): UserSessionRecord | null {
  return getState().sessions.get(sessionId) ?? null;
}

export function revokeSessionById(sessionId: string, reason = "User logged out"): boolean {
  const session = getState().sessions.get(sessionId);
  if (!session) return false;
  session.revokedAt = new Date().toISOString();
  session.revocationReason = reason;
  persistState();
  return true;
}

export function revokeAllUserSessions(userId: string, reason = "Administrative revocation"): number {
  let count = 0;
  const now = new Date().toISOString();
  for (const session of getState().sessions.values()) {
    if (session.userId === userId && !session.revokedAt) {
      session.revokedAt = now;
      session.revocationReason = reason;
      count += 1;
    }
  }
  if (count > 0) {
    persistState();
  }
  return count;
}

// ------------------------------------------------------------------------------
// Users & Public OTP Auth
// ------------------------------------------------------------------------------
export function findUserById(userId: string): InternalUserRecord | null {
  return getState().users.find((u) => u.id === userId) ?? null;
}

export function findPublicUserById(userId: string): PublicUser | null {
  const user = findUserById(userId);
  return user ? toPublicUser(user) : null;
}

export function findUserByIdentifier(channel: "phone" | "gmail" | "email", identifier: string): InternalUserRecord | null {
  const isEmailLike = channel === "gmail" || channel === "email";
  return (
    getState().users.find((u) => (isEmailLike ? u.email === identifier : u.phone === identifier)) ??
    null
  );
}

export function createPublicOtpChallenge(challenge: PublicOtpChallengeRecord): PublicOtpChallengeRecord {
  const s = getState();
  const now = new Date().toISOString();
  // Invalidate earlier unused challenges for the same identifier
  for (const existing of s.publicOtpChallenges) {
    if (existing.identifier === challenge.identifier && !existing.consumedAt && !existing.invalidatedAt) {
      existing.invalidatedAt = now;
    }
  }
  s.publicOtpChallenges.push(challenge);
  persistState();
  return challenge;
}

export function getRecentPublicOtpChallenges(identifier: string, windowMs: number): PublicOtpChallengeRecord[] {
  const cutoff = Date.now() - windowMs;
  return getState().publicOtpChallenges.filter(
    (c) => c.identifier === identifier && new Date(c.createdAt).getTime() >= cutoff
  );
}

export function findPublicOtpChallenge(challengeId: string): PublicOtpChallengeRecord | null {
  return getState().publicOtpChallenges.find((c) => c.id === challengeId) ?? null;
}

export function incrementPublicOtpAttempts(challengeId: string): PublicOtpChallengeRecord | null {
  const ch = findPublicOtpChallenge(challengeId);
  if (!ch) return null;
  ch.attempts += 1;
  persistState();
  return ch;
}

export function consumePublicOtpChallenge(challengeId: string): void {
  const ch = findPublicOtpChallenge(challengeId);
  if (ch) {
    ch.consumedAt = new Date().toISOString();
    persistState();
  }
}

export function upsertUserFromOtp(params: {
  channel: "phone" | "gmail" | "email";
  identifier: string;
  userType: "OWNER" | "TENANT_BUYER";
  fullName: string | null;
  countryCode: string;
  countryName: string;
  cityId: string;
  cityName: string;
}): PublicUser {
  const s = getState();
  const isEmailLike = params.channel === "gmail" || params.channel === "email";
  const mappedRole: RoleCode = params.userType === "OWNER" ? "OWNER" : "BUYER_TENANT";

  const existing = s.users.find((u) =>
    isEmailLike ? u.email === params.identifier : u.phone === params.identifier
  );

  if (existing) {
    if (!existing.roles.includes(mappedRole)) {
      existing.roles.push(mappedRole);
    }
    if (!existing.verifiedChannels.includes(params.channel)) {
      existing.verifiedChannels.push(params.channel);
    }
    if (params.fullName && params.fullName.trim()) {
      existing.fullName = params.fullName.trim();
    }
    existing.activeUserType = params.userType;
    existing.countryCode = params.countryCode;
    existing.countryName = params.countryName;
    existing.cityId = params.cityId;
    existing.cityName = params.cityName;
    persistState();
    return toPublicUser(existing);
  }

  const created: InternalUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    fullName: params.fullName?.trim() || "Arise Member",
    email: isEmailLike ? params.identifier : null,
    phone: !isEmailLike ? params.identifier : null,
    activeUserType: params.userType,
    roles: [mappedRole],
    countryCode: params.countryCode,
    countryName: params.countryName,
    cityId: params.cityId,
    cityName: params.cityName,
    contactCredits: params.userType === "TENANT_BUYER" ? 3 : 0,
    verifiedChannels: [params.channel],
    wishlistIds: [],
    unlockedListingIds: [],
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };

  s.users.push(created);
  pushNotification(
    created.id,
    "Welcome to Arise Global Properties",
    "Your India account is verified. Explore approved properties across India.",
    "ACCOUNT"
  );
  persistState();
  return toPublicUser(created);
}

export function updateUserPreferences(
  userId: string,
  updates: {
    countryCode?: string;
    countryName?: string;
    cityId?: string;
    cityName?: string;
    activeUserType?: "OWNER" | "TENANT_BUYER";
  }
): PublicUser | null {
  const user = findUserById(userId);
  if (!user) return null;
  if (updates.countryCode) user.countryCode = updates.countryCode;
  if (updates.countryName) user.countryName = updates.countryName;
  if (updates.cityId) user.cityId = updates.cityId;
  if (updates.cityName) user.cityName = updates.cityName;
  if (updates.activeUserType) {
    user.activeUserType = updates.activeUserType;
    const role: RoleCode = updates.activeUserType === "OWNER" ? "OWNER" : "BUYER_TENANT";
    if (!user.roles.includes(role)) {
      user.roles.push(role);
    }
  }
  persistState();
  return toPublicUser(user);
}

// ------------------------------------------------------------------------------
// Privileged Admin & Super Admin Bootstrap, MFA, Lockout & Audit
// ------------------------------------------------------------------------------
export async function bootstrapSuperAdmin(params: {
  email: string;
  fullName: string;
  password: string;
}): Promise<{
  ok: true;
  userId: string;
  email: string;
  totpSecret: string;
  otpAuthUri: string;
  recoveryCodes: string[];
} | { ok: false; error: string }> {
  const s = getState();
  if (s.bootstrapLocked) {
    return {
      ok: false,
      error: "Super Administrator bootstrap is already locked. Use the Super Admin portal to manage privileged accounts.",
    };
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const passwordHash = await hashPasswordArgon2id(params.password);
  const userId = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const user: InternalUserRecord = {
    id: userId,
    fullName: params.fullName.trim(),
    email: normalizedEmail,
    phone: null,
    activeUserType: "OWNER",
    roles: ["SUPER_ADMIN"],
    countryCode: "IN",
    countryName: "India",
    cityId: "in-bengaluru",
    cityName: "Bengaluru",
    contactCredits: 0,
    verifiedChannels: ["email"],
    wishlistIds: [],
    unlockedListingIds: [],
    status: "ACTIVE",
    createdAt: now,
  };
  s.users.push(user);

  s.adminAccounts.set(userId, {
    userId,
    portalType: "SUPER_ADMIN",
    passwordHash,
    mustReauthForCritical: true,
    bootstrapLocked: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    suspendedAt: null,
    suspendedReason: null,
    lastLoginAt: null,
  });

  const totpSecret = generateTotpSecret();
  const aad = `mfa_methods:${userId}:totp`;
  const secretCiphertext = encryptWithEnvelope(totpSecret, aad);

  s.mfaMethods.push({
    id: `mfa_${crypto.randomUUID()}`,
    userId,
    methodType: "TOTP",
    label: "Super Admin Authenticator",
    secretCiphertext,
    secretKeyVersion: process.env.ARISE_KMS_ACTIVE_KEY_VERSION || "v1",
    credentialId: null,
    publicKeyBase64: null,
    counter: 0,
    transports: [],
    verifiedAt: now,
    isPrimary: true,
    revokedAt: null,
  });

  const plainRecoveryCodes = generateRecoveryCodes(10);
  for (const code of plainRecoveryCodes) {
    const salt = createSalt();
    s.recoveryCodes.push({
      id: `rec_${crypto.randomUUID()}`,
      userId,
      codeHash: hashRecoveryCode(code, salt),
      salt,
      usedAt: null,
    });
  }

  s.bootstrapLocked = true;

  logAdminAudit({
    actorUserId: userId,
    portalType: "SUPER_ADMIN",
    eventType: "SUPER_ADMIN_BOOTSTRAPPED",
    outcome: "SUCCESS",
    reason: "Initial Super Administrator created via controlled bootstrap",
    targetUserId: userId,
    ipHash: null,
    userAgent: null,
    metadata: { email: normalizedEmail },
  });
  persistState();

  return {
    ok: true,
    userId,
    email: normalizedEmail,
    totpSecret,
    otpAuthUri: buildOtpAuthUri({
      issuer: process.env.ADMIN_MFA_ISSUER || "Arise Global Properties",
      accountName: normalizedEmail,
      secret: totpSecret,
    }),
    recoveryCodes: plainRecoveryCodes,
  };
}

export async function createPrivilegedAdminAccount(params: {
  actorUserId: string;
  email: string;
  fullName: string;
  password: string;
  portalType?: AdminPortalType;
}): Promise<{
  ok: true;
  userId: string;
  email: string;
  totpSecret: string;
  otpAuthUri: string;
  recoveryCodes: string[];
} | { ok: false; status: number; error: string }> {
  const s = getState();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (s.users.some((u) => u.email === normalizedEmail)) {
    return { ok: false, status: 409, error: "An account with this email already exists." };
  }

  const portalType = params.portalType ?? "ADMIN";
  const passwordHash = await hashPasswordArgon2id(params.password);
  const userId = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const user: InternalUserRecord = {
    id: userId,
    fullName: params.fullName.trim(),
    email: normalizedEmail,
    phone: null,
    activeUserType: "OWNER",
    roles: [portalType === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN"],
    countryCode: "IN",
    countryName: "India",
    cityId: "in-bengaluru",
    cityName: "Bengaluru",
    contactCredits: 0,
    verifiedChannels: ["email"],
    wishlistIds: [],
    unlockedListingIds: [],
    status: "ACTIVE",
    createdAt: now,
  };
  s.users.push(user);

  s.adminAccounts.set(userId, {
    userId,
    portalType,
    passwordHash,
    mustReauthForCritical: true,
    bootstrapLocked: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
    suspendedAt: null,
    suspendedReason: null,
    lastLoginAt: null,
  });

  const totpSecret = generateTotpSecret();
  const aad = `mfa_methods:${userId}:totp`;
  const secretCiphertext = encryptWithEnvelope(totpSecret, aad);

  s.mfaMethods.push({
    id: `mfa_${crypto.randomUUID()}`,
    userId,
    methodType: "TOTP",
    label: `${portalType} Authenticator`,
    secretCiphertext,
    secretKeyVersion: process.env.ARISE_KMS_ACTIVE_KEY_VERSION || "v1",
    credentialId: null,
    publicKeyBase64: null,
    counter: 0,
    transports: [],
    verifiedAt: now,
    isPrimary: true,
    revokedAt: null,
  });

  const plainRecoveryCodes = generateRecoveryCodes(10);
  for (const code of plainRecoveryCodes) {
    const salt = createSalt();
    s.recoveryCodes.push({
      id: `rec_${crypto.randomUUID()}`,
      userId,
      codeHash: hashRecoveryCode(code, salt),
      salt,
      usedAt: null,
    });
  }

  logAdminAudit({
    actorUserId: params.actorUserId,
    portalType: "SUPER_ADMIN",
    eventType: "PRIVILEGED_ACCOUNT_CREATED",
    outcome: "SUCCESS",
    reason: `Created ${portalType} account`,
    targetUserId: userId,
    ipHash: null,
    userAgent: null,
    metadata: { email: normalizedEmail, portalType },
  });
  persistState();

  return {
    ok: true,
    userId,
    email: normalizedEmail,
    totpSecret,
    otpAuthUri: buildOtpAuthUri({
      issuer: process.env.ADMIN_MFA_ISSUER || "Arise Global Properties",
      accountName: normalizedEmail,
      secret: totpSecret,
    }),
    recoveryCodes: plainRecoveryCodes,
  };
}

export async function startPrivilegedLoginChallenge(params: {
  email: string;
  password: string;
  portalType: AdminPortalType;
  ipHash: string | null;
  userAgent: string | null;
}): Promise<
  | {
      ok: true;
      challengeId: string;
      expiresAt: string;
      availableMethods: Array<"TOTP" | "EMAIL_OTP" | "RECOVERY_CODE">;
    }
  | { ok: false; status: number; code: string; error: string }
> {
  const s = getState();
  const normalizedEmail = params.email.trim().toLowerCase();
  const user = s.users.find((u) => u.email === normalizedEmail);
  const adminAccount = user ? s.adminAccounts.get(user.id) : undefined;

  if (!user || !adminAccount) {
    logAdminAudit({
      actorUserId: null,
      portalType: params.portalType,
      eventType: "ADMIN_LOGIN_STEP1",
      outcome: "FAILURE",
      reason: "Unknown privileged account",
      targetUserId: null,
      ipHash: params.ipHash,
      userAgent: params.userAgent,
      metadata: { email: normalizedEmail },
    });
    persistState();
    return { ok: false, status: 401, code: "INVALID_CREDENTIALS", error: "Invalid credentials." };
  }

  if (adminAccount.portalType !== params.portalType) {
    logAdminAudit({
      actorUserId: user.id,
      portalType: params.portalType,
      eventType: "ADMIN_PORTAL_MISMATCH",
      outcome: "BLOCKED",
      reason: `Account belongs to ${adminAccount.portalType}, attempted ${params.portalType}`,
      targetUserId: user.id,
      ipHash: params.ipHash,
      userAgent: params.userAgent,
      metadata: {},
    });
    persistState();
    return {
      ok: false,
      status: 403,
      code: "PORTAL_FORBIDDEN",
      error: "This account is not authorised for this portal.",
    };
  }

  if (user.status === "SUSPENDED" || adminAccount.suspendedAt) {
    return { ok: false, status: 403, code: "ACCOUNT_SUSPENDED", error: "Account is suspended." };
  }

  if (adminAccount.lockedUntil && new Date(adminAccount.lockedUntil).getTime() > Date.now()) {
    return {
      ok: false,
      status: 429,
      code: "ACCOUNT_LOCKED",
      error: "Account is temporarily locked due to repeated failed attempts.",
    };
  }

  const passwordMatches = await verifyPasswordArgon2id(params.password, adminAccount.passwordHash);
  if (!passwordMatches) {
    adminAccount.failedLoginAttempts += 1;
    if (adminAccount.failedLoginAttempts >= 5) {
      adminAccount.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      recordSecurityEvent({
        severity: "HIGH",
        eventType: "ADMIN_BRUTE_FORCE_LOCKOUT",
        actorUserId: user.id,
        ipHash: params.ipHash,
        details: { portalType: params.portalType, failedAttempts: adminAccount.failedLoginAttempts },
      });
    }
    logAdminAudit({
      actorUserId: user.id,
      portalType: params.portalType,
      eventType: "ADMIN_LOGIN_STEP1",
      outcome: "FAILURE",
      reason: "Invalid password",
      targetUserId: user.id,
      ipHash: params.ipHash,
      userAgent: params.userAgent,
      metadata: { failedLoginAttempts: adminAccount.failedLoginAttempts },
    });
    persistState();
    return { ok: false, status: 401, code: "INVALID_CREDENTIALS", error: "Invalid credentials." };
  }

  adminAccount.failedLoginAttempts = 0;
  adminAccount.lockedUntil = null;

  // Invalidate any prior unused MFA challenges for this user
  const nowIso = new Date().toISOString();
  for (const ch of s.mfaChallenges) {
    if (ch.userId === user.id && !ch.consumedAt && !ch.invalidatedAt) {
      ch.invalidatedAt = nowIso;
    }
  }

  const challenge: MfaChallengeRecord = {
    id: `mfa_ch_${crypto.randomUUID()}`,
    userId: user.id,
    portalType: params.portalType,
    challengeType: "TOTP",
    otpHash: null,
    salt: null,
    webauthnChallenge: null,
    attempts: 0,
    maxAttempts: 5,
    expiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
    consumedAt: null,
    invalidatedAt: null,
    createdAt: nowIso,
  };
  s.mfaChallenges.push(challenge);

  logAdminAudit({
    actorUserId: user.id,
    portalType: params.portalType,
    eventType: "ADMIN_LOGIN_STEP1",
    outcome: "SUCCESS",
    reason: "Password verified; fresh MFA challenge issued",
    targetUserId: user.id,
    ipHash: params.ipHash,
    userAgent: params.userAgent,
    metadata: { challengeId: challenge.id },
  });
  persistState();

  return {
    ok: true,
    challengeId: challenge.id,
    expiresAt: challenge.expiresAt,
    availableMethods: ["TOTP", "EMAIL_OTP", "RECOVERY_CODE"],
  };
}

export function issueAdminFallbackOtp(params: {
  challengeId: string;
  ipHash: string | null;
}):
  | { ok: true; maskedDestination: string; expiresAt: string; internalCodeForDelivery: string; email: string }
  | { ok: false; status: number; error: string } {
  const s = getState();
  const baseChallenge = s.mfaChallenges.find((c) => c.id === params.challengeId);
  if (!baseChallenge || baseChallenge.consumedAt || baseChallenge.invalidatedAt) {
    return { ok: false, status: 404, error: "Active MFA challenge not found." };
  }
  if (new Date(baseChallenge.expiresAt).getTime() <= Date.now()) {
    return { ok: false, status: 400, error: "MFA challenge expired. Restart login." };
  }

  const user = findUserById(baseChallenge.userId);
  // Pre-verified destination ONLY (never user-supplied during challenge!)
  if (!user || !user.email || !user.verifiedChannels.includes("email")) {
    return { ok: false, status: 400, error: "No pre-verified fallback email on file." };
  }

  // Invalidate any earlier unused fallback OTP on this challenge
  const code = generateOtpCode();
  const salt = createSalt();
  baseChallenge.challengeType = "EMAIL_OTP";
  baseChallenge.otpHash = hashOtp(code, salt);
  baseChallenge.salt = salt;
  baseChallenge.expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

  logAdminAudit({
    actorUserId: user.id,
    portalType: baseChallenge.portalType,
    eventType: "ADMIN_FALLBACK_OTP_ISSUED",
    outcome: "SUCCESS",
    reason: "Issued server-generated OTP to pre-verified email",
    targetUserId: user.id,
    ipHash: params.ipHash,
    userAgent: null,
    metadata: {},
  });
  persistState();

  return {
    ok: true,
    maskedDestination: `${user.email.slice(0, 2)}***@${user.email.split("@")[1]}`,
    expiresAt: baseChallenge.expiresAt,
    internalCodeForDelivery: code,
    email: user.email,
  };
}

export function verifyPrivilegedMfaChallenge(params: {
  challengeId: string;
  portalType: AdminPortalType;
  method: "TOTP" | "EMAIL_OTP" | "RECOVERY_CODE";
  code: string;
  ipHash: string | null;
  userAgent: string | null;
}):
  | { ok: true; user: PublicUser; mfaLevel: MfaLevel; portalType: AdminPortalType }
  | { ok: false; status: number; code: string; error: string } {
  const s = getState();
  const challenge = s.mfaChallenges.find((c) => c.id === params.challengeId);
  if (!challenge) {
    return { ok: false, status: 404, code: "CHALLENGE_NOT_FOUND", error: "MFA challenge not found." };
  }
  if (challenge.portalType !== params.portalType) {
    return { ok: false, status: 403, code: "PORTAL_MISMATCH", error: "Challenge belongs to another portal." };
  }
  if (challenge.consumedAt) {
    return { ok: false, status: 400, code: "CHALLENGE_USED", error: "This MFA challenge has already been used." };
  }
  if (challenge.invalidatedAt) {
    return { ok: false, status: 400, code: "CHALLENGE_INVALIDATED", error: "This MFA challenge was superseded." };
  }
  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    return { ok: false, status: 400, code: "CHALLENGE_EXPIRED", error: "MFA challenge expired. Restart login." };
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    return { ok: false, status: 429, code: "TOO_MANY_ATTEMPTS", error: "Maximum MFA attempts exceeded." };
  }

  const user = findUserById(challenge.userId);
  const adminAccount = user ? s.adminAccounts.get(user.id) : undefined;
  if (!user || !adminAccount || user.status === "SUSPENDED" || adminAccount.suspendedAt) {
    return { ok: false, status: 403, code: "ACCOUNT_SUSPENDED", error: "Account is unavailable." };
  }

  let verified = false;
  let mfaLevel: MfaLevel = "TOTP";

  if (params.method === "TOTP") {
    const totpMethod = s.mfaMethods.find(
      (m) => m.userId === user.id && m.methodType === "TOTP" && !m.revokedAt && m.secretCiphertext
    );
    if (!totpMethod || !totpMethod.secretCiphertext) {
      return { ok: false, status: 400, code: "TOTP_NOT_CONFIGURED", error: "TOTP is not configured." };
    }
    const secret = decryptWithEnvelope(totpMethod.secretCiphertext, `mfa_methods:${user.id}:totp`);
    const lastUsedStep = s.totpLastUsedStep.get(totpMethod.id) ?? null;
    const result = verifyTotpCode(secret, params.code, { lastUsedStep });
    if (result.valid && result.matchedStep !== null) {
      verified = true;
      mfaLevel = "TOTP";
      s.totpLastUsedStep.set(totpMethod.id, result.matchedStep);
    }
  } else if (params.method === "EMAIL_OTP") {
    if (challenge.challengeType === "EMAIL_OTP" && challenge.otpHash && challenge.salt) {
      verified = verifyOtpHash(params.code.trim(), challenge.salt, challenge.otpHash);
      mfaLevel = "OTP";
    }
  } else if (params.method === "RECOVERY_CODE") {
    const match = s.recoveryCodes.find(
      (rc) => rc.userId === user.id && !rc.usedAt && verifyRecoveryCodeHash(params.code, rc.salt, rc.codeHash)
    );
    if (match) {
      match.usedAt = new Date().toISOString();
      verified = true;
      mfaLevel = "RECOVERY_CODE";
      recordSecurityEvent({
        severity: "MEDIUM",
        eventType: "ADMIN_RECOVERY_CODE_USED",
        actorUserId: user.id,
        ipHash: params.ipHash,
        details: { portalType: params.portalType },
      });
      pushNotification(
        user.id,
        "Security Alert: Recovery Code Used",
        "A single-use MFA recovery code was used to sign in to your privileged account.",
        "SECURITY"
      );
    }
  }

  if (!verified) {
    challenge.attempts += 1;
    if (challenge.attempts >= challenge.maxAttempts) {
      recordSecurityEvent({
        severity: "HIGH",
        eventType: "ADMIN_MFA_ATTEMPTS_EXCEEDED",
        actorUserId: user.id,
        ipHash: params.ipHash,
        details: { portalType: params.portalType, method: params.method },
      });
    }
    logAdminAudit({
      actorUserId: user.id,
      portalType: params.portalType,
      eventType: "ADMIN_LOGIN_STEP2_MFA",
      outcome: "FAILURE",
      reason: `Invalid ${params.method} code`,
      targetUserId: user.id,
      ipHash: params.ipHash,
      userAgent: params.userAgent,
      metadata: { attempts: challenge.attempts, method: params.method },
    });
    persistState();
    return {
      ok: false,
      status: 400,
      code: "INVALID_MFA_CODE",
      error: "Invalid or already-used verification code.",
    };
  }

  challenge.consumedAt = new Date().toISOString();
  adminAccount.lastLoginAt = challenge.consumedAt;

  logAdminAudit({
    actorUserId: user.id,
    portalType: params.portalType,
    eventType: "ADMIN_LOGIN_STEP2_MFA",
    outcome: "SUCCESS",
    reason: `MFA verified via ${params.method}`,
    targetUserId: user.id,
    ipHash: params.ipHash,
    userAgent: params.userAgent,
    metadata: { method: params.method },
  });
  persistState();

  return {
    ok: true,
    user: toPublicUser(user),
    mfaLevel,
    portalType: params.portalType,
  };
}

export function verifyUserTotpForReauth(userId: string, code: string): boolean {
  const s = getState();
  const totpMethod = s.mfaMethods.find(
    (m) => m.userId === userId && m.methodType === "TOTP" && !m.revokedAt && m.secretCiphertext
  );
  if (!totpMethod || !totpMethod.secretCiphertext) return false;
  const secret = decryptWithEnvelope(totpMethod.secretCiphertext, `mfa_methods:${userId}:totp`);
  const lastUsedStep = s.totpLastUsedStep.get(totpMethod.id) ?? null;
  const res = verifyTotpCode(secret, code, { lastUsedStep });
  if (res.valid && res.matchedStep !== null) {
    s.totpLastUsedStep.set(totpMethod.id, res.matchedStep);
    persistState();
    return true;
  }
  return false;
}

export function suspendPrivilegedAccount(params: {
  actorUserId: string;
  targetUserId: string;
  reason: string;
}): { ok: true; revokedSessions: number } | { ok: false; status: number; error: string } {
  const s = getState();
  const target = findUserById(params.targetUserId);
  if (!target) {
    return { ok: false, status: 404, error: "Target account not found." };
  }
  if (target.roles.includes("SUPER_ADMIN") && target.id !== params.actorUserId) {
    // Only Super Admin can manage Super Admin; Admins are blocked by RBAC before calling
  }
  target.status = "SUSPENDED";
  const adminAccount = s.adminAccounts.get(target.id);
  if (adminAccount) {
    adminAccount.suspendedAt = new Date().toISOString();
    adminAccount.suspendedReason = params.reason;
  }
  const revokedSessions = revokeAllUserSessions(target.id, `Account suspended: ${params.reason}`);
  logAdminAudit({
    actorUserId: params.actorUserId,
    portalType: "SUPER_ADMIN",
    eventType: "ACCOUNT_SUSPENDED",
    outcome: "SUCCESS",
    reason: params.reason,
    targetUserId: target.id,
    ipHash: null,
    userAgent: null,
    metadata: { revokedSessions },
  });
  persistState();
  return { ok: true, revokedSessions };
}

export function getAdminAuditLogs(): AdminAccessAuditEvent[] {
  return structuredClone(getState().adminAccessAuditLogs);
}

export function getSecurityEvents(): SecurityEventRecord[] {
  return structuredClone(getState().securityEvents);
}

// ------------------------------------------------------------------------------
// Option C Listings & Ported Marketplace Workflows
// ------------------------------------------------------------------------------
export interface ListingSearchFilters {
  cityId?: string;
  countryCode?: string;
  listingType?: string;
  category?: string;
  propertyTypeCode?: string;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  bedrooms?: number;
  furnished?: string;
  fireNoc?: boolean;
  minWorkstations?: number;
  minClearHeightFt?: number;
  minPowerLoadKw?: number;
  craneProvision?: boolean;
  landUseZone?: string;
  conversionStatus?: string;
  cornerPlot?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "area_desc";
  q?: string;
}

export function getPublicPublishedListings(filters: ListingSearchFilters): PropertyListingRecord[] {
  const s = getState();
  const enabledCodes = new Set(s.countries.filter(isCountryPubliclyEnabled).map((c) => c.code));
  const now = Date.now();
  const query = String(filters.q || "").trim().toLowerCase();

  const matched = s.listings.filter((item) => {
    if (item.status !== "PUBLISHED") return false;
    if (!enabledCodes.has(item.countryCode)) return false;
    if (item.expiresAt && new Date(item.expiresAt).getTime() <= now) return false;
    if (filters.countryCode && item.countryCode !== filters.countryCode.toUpperCase()) return false;
    if (filters.cityId && item.cityId !== filters.cityId) return false;
    if (filters.listingType && filters.listingType !== "ALL" && item.listingType !== filters.listingType) {
      return false;
    }
    if (filters.category && filters.category !== "ALL" && item.category !== filters.category) {
      return false;
    }
    if (filters.propertyTypeCode && filters.propertyTypeCode !== "ALL" && item.propertyTypeCode !== filters.propertyTypeCode) {
      return false;
    }
    if (filters.minPrice && Number.isFinite(filters.minPrice) && item.price < filters.minPrice) {
      return false;
    }
    if (filters.maxPrice && Number.isFinite(filters.maxPrice) && item.price > filters.maxPrice) {
      return false;
    }
    if (filters.minArea && Number.isFinite(filters.minArea) && item.areaSqft < filters.minArea) {
      return false;
    }
    if (filters.maxArea && Number.isFinite(filters.maxArea) && item.areaSqft > filters.maxArea) {
      return false;
    }

    // Category-specific filters
    if (filters.bedrooms && Number.isFinite(filters.bedrooms)) {
      if (item.bedrooms === null || item.bedrooms < filters.bedrooms) return false;
    }
    if (filters.furnished && filters.furnished !== "ALL") {
      if (item.furnished.toLowerCase() !== filters.furnished.toLowerCase()) return false;
    }
    if (filters.fireNoc) {
      if (!item.commercialDetails?.fireNoc) return false;
    }
    if (filters.minWorkstations && Number.isFinite(filters.minWorkstations)) {
      const seats = item.commercialDetails?.workstations ?? 0;
      if (seats < filters.minWorkstations) return false;
    }
    if (filters.minClearHeightFt && Number.isFinite(filters.minClearHeightFt)) {
      const h = item.industrialDetails?.clearHeightFt ?? 0;
      if (h < filters.minClearHeightFt) return false;
    }
    if (filters.minPowerLoadKw && Number.isFinite(filters.minPowerLoadKw)) {
      const kw = item.industrialDetails?.powerLoadKw ?? 0;
      if (kw < filters.minPowerLoadKw) return false;
    }
    if (filters.craneProvision) {
      if (!item.industrialDetails?.craneProvision) return false;
    }
    if (filters.landUseZone && filters.landUseZone !== "ALL") {
      if (item.landDetails?.landUseZone !== filters.landUseZone) return false;
    }
    if (filters.conversionStatus && filters.conversionStatus !== "ALL") {
      if (item.landDetails?.conversionStatus !== filters.conversionStatus) return false;
    }
    if (filters.cornerPlot) {
      if (!item.landDetails?.cornerPlot) return false;
    }

    if (query) {
      const hay = [
        item.title,
        item.description,
        item.neighborhood,
        item.cityName,
        item.referenceNo,
        item.propertyTypeCode,
        item.amenities.join(" "),
        item.highlights.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (filters.sort === "price_asc") {
    return [...matched].sort((a, b) => a.price - b.price);
  }
  if (filters.sort === "price_desc") {
    return [...matched].sort((a, b) => b.price - a.price);
  }
  if (filters.sort === "area_desc") {
    return [...matched].sort((a, b) => b.areaSqft - a.areaSqft);
  }
  return matched;
}

export function getListingForActor(
  listingId: string,
  actor: { userId: string; roles: RoleCode[] } | null
): PropertyListingRecord | null {
  const s = getState();
  const listing = s.listings.find((l) => l.id === listingId);
  if (!listing) return null;

  const country = s.countries.find((c) => c.code === listing.countryCode);
  const countryEnabled = country ? isCountryPubliclyEnabled(country) : false;

  if (listing.status === "PUBLISHED" && countryEnabled) {
    return listing;
  }

  if (!actor) return null;
  if (
    actor.userId === listing.creatorId ||
    actor.userId === listing.ownerId ||
    actor.roles.includes("ADMIN") ||
    actor.roles.includes("SUPER_ADMIN")
  ) {
    return listing;
  }

  return null;
}

export function getOwnerListings(userId: string): PropertyListingRecord[] {
  return structuredClone(
    getState().listings.filter((l) => l.ownerId === userId || l.creatorId === userId)
  );
}

export function getAdminReviewListings(): PropertyListingRecord[] {
  return structuredClone(getState().listings);
}

export function createPrivateListingDraft(params: {
  creatorId: string;
  ownerName: string;
  countryCode: string;
  cityId: string;
  cityName: string;
  currencyCode: string;
  currencySymbol: string;
  neighborhood: string;
  category?: PropertyCategory;
  propertyTypeCode?: string;
  listingType: "RENT" | "SALE";
  title: string;
  description?: string;
  highlights?: string[];
  price: number;
  bedrooms: number | null;
  bathrooms: number | null;
  areaSqft: number;
  furnished: string;
  amenities: string[];
  submitForVerification?: boolean;
  residentialDetails?: ResidentialPropertyDetails | null;
  commercialDetails?: CommercialPropertyDetails | null;
  industrialDetails?: IndustrialPropertyDetails | null;
  landDetails?: LandPropertyDetails | null;
}): PropertyListingRecord {
  const s = getState();
  const now = new Date().toISOString();
  const category = params.category ?? "RESIDENTIAL";
  const accentByCategory: Record<PropertyCategory, string> = {
    RESIDENTIAL: "from-violet-600 to-indigo-800",
    COMMERCIAL: "from-slate-700 to-indigo-800",
    INDUSTRIAL: "from-emerald-700 to-teal-900",
    LAND: "from-lime-700 to-emerald-800",
  };

  const listing: PropertyListingRecord = {
    id: `prop_${crypto.randomUUID().slice(0, 8)}`,
    referenceNo: `AGP-${params.countryCode}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    countryCode: params.countryCode,
    cityId: params.cityId,
    cityName: params.cityName,
    neighborhood: params.neighborhood,
    category,
    propertyTypeCode: params.propertyTypeCode ?? "APARTMENT_FLAT",
    listingType: params.listingType,
    // Option C: New listings are ALWAYS private DRAFT or VERIFICATION_PENDING — NEVER PUBLISHED!
    status: params.submitForVerification ? "VERIFICATION_PENDING" : "DRAFT",
    title: params.title,
    description: params.description?.trim() ?? "",
    highlights: params.highlights ?? [],
    price: params.price,
    currencyCode: params.currencyCode,
    currencySymbol: params.currencySymbol,
    priceSuffix: params.listingType === "RENT" ? "/mo" : "",
    bedrooms: category === "RESIDENTIAL" ? params.bedrooms : null,
    bathrooms: category === "LAND" ? null : params.bathrooms,
    areaSqft: params.areaSqft,
    furnished: params.furnished,
    amenities: params.amenities,
    creatorId: params.creatorId,
    ownerId: params.creatorId,
    ownerName: params.ownerName,
    identityVerified: false,
    documentAuthenticityChecked: false,
    ownershipAuthorityVerified: false,
    verified: false,
    accent: accentByCategory[category],
    expiresAt: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
    coverMediaId: null,
    residentialDetails: category === "RESIDENTIAL" ? params.residentialDetails ?? null : null,
    commercialDetails: category === "COMMERCIAL" ? params.commercialDetails ?? null : null,
    industrialDetails: category === "INDUSTRIAL" ? params.industrialDetails ?? null : null,
    landDetails: category === "LAND" ? params.landDetails ?? null : null,
  };

  s.listings.unshift(listing);
  pushNotification(
    params.creatorId,
    params.submitForVerification ? "Listing Submitted for Verification" : "Private Draft Saved",
    `"${listing.title}" (${listing.referenceNo}) is saved privately under Option C policy until verification and admin approval complete.`,
    "LISTING"
  );
  persistState();
  return listing;
}

const OWNER_EDITABLE_STATUSES = new Set<ListingStatus>([
  "DRAFT",
  "VERIFICATION_PENDING",
  "ADDITIONAL_DOCUMENTS_REQUIRED",
]);

export function updateOwnerListingDraft(params: {
  actorUserId: string;
  listingId: string;
  patch: {
    title?: string;
    description?: string;
    highlights?: string[];
    neighborhood?: string;
    propertyTypeCode?: string;
    listingType?: "RENT" | "SALE";
    price?: number;
    bedrooms?: number | null;
    bathrooms?: number | null;
    areaSqft?: number;
    furnished?: string;
    amenities?: string[];
    cityId?: string;
    cityName?: string;
    statusAction?: "SAVE_DRAFT" | "SUBMIT_FOR_VERIFICATION" | "WITHDRAW";
    residentialDetails?: ResidentialPropertyDetails | null;
    commercialDetails?: CommercialPropertyDetails | null;
    industrialDetails?: IndustrialPropertyDetails | null;
    landDetails?: LandPropertyDetails | null;
  };
}): { ok: true; listing: PropertyListingRecord } | { ok: false; status: number; error: string } {
  const s = getState();
  const listing = s.listings.find((l) => l.id === params.listingId);
  if (!listing) {
    return { ok: false, status: 404, error: "Listing not found." };
  }
  if (listing.ownerId !== params.actorUserId && listing.creatorId !== params.actorUserId) {
    return { ok: false, status: 403, error: "Only the property owner can edit this listing." };
  }
  if (!OWNER_EDITABLE_STATUSES.has(listing.status)) {
    return {
      ok: false,
      status: 409,
      error: `Listings in status ${listing.status} cannot be edited directly by the owner.`,
    };
  }

  const p = params.patch;
  if (p.title !== undefined) listing.title = p.title;
  if (p.description !== undefined) listing.description = p.description;
  if (p.highlights !== undefined) listing.highlights = p.highlights;
  if (p.neighborhood !== undefined) listing.neighborhood = p.neighborhood;
  if (p.propertyTypeCode !== undefined) listing.propertyTypeCode = p.propertyTypeCode;
  if (p.listingType !== undefined) {
    listing.listingType = p.listingType;
    listing.priceSuffix = p.listingType === "RENT" ? "/mo" : "";
  }
  if (p.price !== undefined) listing.price = p.price;
  if (p.bedrooms !== undefined) listing.bedrooms = listing.category === "RESIDENTIAL" ? p.bedrooms : null;
  if (p.bathrooms !== undefined) listing.bathrooms = listing.category === "LAND" ? null : p.bathrooms;
  if (p.areaSqft !== undefined) listing.areaSqft = p.areaSqft;
  if (p.furnished !== undefined) listing.furnished = p.furnished;
  if (p.amenities !== undefined) listing.amenities = p.amenities;
  if (p.cityId !== undefined && p.cityName !== undefined) {
    listing.cityId = p.cityId;
    listing.cityName = p.cityName;
  }

  if (listing.category === "RESIDENTIAL" && p.residentialDetails !== undefined) {
    listing.residentialDetails = p.residentialDetails;
  } else if (listing.category === "COMMERCIAL" && p.commercialDetails !== undefined) {
    listing.commercialDetails = p.commercialDetails;
  } else if (listing.category === "INDUSTRIAL" && p.industrialDetails !== undefined) {
    listing.industrialDetails = p.industrialDetails;
  } else if (listing.category === "LAND" && p.landDetails !== undefined) {
    listing.landDetails = p.landDetails;
  }

  if (p.statusAction === "SUBMIT_FOR_VERIFICATION") {
    listing.status = "VERIFICATION_PENDING";
    pushNotification(
      params.actorUserId,
      "Submitted for Verification",
      `"${listing.title}" (${listing.referenceNo}) is queued for verification review.`,
      "LISTING"
    );
  } else if (p.statusAction === "WITHDRAW") {
    listing.status = "WITHDRAWN";
    pushNotification(
      params.actorUserId,
      "Listing Withdrawn",
      `"${listing.title}" (${listing.referenceNo}) was withdrawn by owner.`,
      "LISTING"
    );
  } else if (p.statusAction === "SAVE_DRAFT" && listing.status === "VERIFICATION_PENDING") {
    listing.status = "DRAFT";
  }

  listing.updatedAt = new Date().toISOString();
  persistState();
  return { ok: true, listing: structuredClone(listing) };
}

export function deleteOwnerDraftListing(params: {
  actorUserId: string;
  listingId: string;
}): { ok: true; removedMediaPaths: string[] } | { ok: false; status: number; error: string } {
  const s = getState();
  const idx = s.listings.findIndex((l) => l.id === params.listingId);
  if (idx === -1) {
    return { ok: false, status: 404, error: "Listing not found." };
  }
  const listing = s.listings[idx]!;
  if (listing.ownerId !== params.actorUserId && listing.creatorId !== params.actorUserId) {
    return { ok: false, status: 403, error: "Only the property owner can delete this draft." };
  }
  if (listing.status !== "DRAFT" && listing.status !== "WITHDRAWN") {
    return {
      ok: false,
      status: 409,
      error: "Only DRAFT or WITHDRAWN listings can be deleted.",
    };
  }
  s.listings.splice(idx, 1);
  const removedMediaPaths = s.propertyMedia
    .filter((m) => m.listingId === params.listingId)
    .map((m) => m.storagePath);
  s.propertyMedia = s.propertyMedia.filter((m) => m.listingId !== params.listingId);
  persistState();
  return { ok: true, removedMediaPaths };
}

export function approveAndPublishListing(params: {
  reviewerId: string;
  listingId: string;
}): { ok: true; listing: PropertyListingRecord } | { ok: false; status: number; error: string } {
  const s = getState();
  const listing = s.listings.find((l) => l.id === params.listingId);
  if (!listing) {
    return { ok: false, status: 404, error: "Listing not found." };
  }
  if (listing.creatorId === params.reviewerId || listing.ownerId === params.reviewerId) {
    return { ok: false, status: 403, error: "Reviewers cannot approve their own listing." };
  }
  listing.identityVerified = true;
  listing.documentAuthenticityChecked = true;
  listing.ownershipAuthorityVerified = true;
  listing.verified = true;
  listing.status = "PUBLISHED";
  listing.publishedAt = new Date().toISOString();
  listing.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  listing.updatedAt = listing.publishedAt;

  // Promote attached private draft media visibility to PUBLIC_LISTING upon publication
  for (const media of s.propertyMedia) {
    if (media.listingId === listing.id) {
      media.visibility = "PUBLIC_LISTING";
    }
  }

  pushNotification(
    listing.ownerId,
    "Listing Published",
    `"${listing.title}" (${listing.referenceNo}) passed verification and is now live.`,
    "LISTING"
  );
  persistState();
  return { ok: true, listing: structuredClone(listing) };
}

export function reviewListingByAdmin(params: {
  reviewerId: string;
  listingId: string;
  action: "REQUEST_DOCUMENTS" | "REJECT";
  reason: string;
}): { ok: true; listing: PropertyListingRecord } | { ok: false; status: number; error: string } {
  const s = getState();
  const listing = s.listings.find((l) => l.id === params.listingId);
  if (!listing) {
    return { ok: false, status: 404, error: "Listing not found." };
  }
  if (listing.creatorId === params.reviewerId || listing.ownerId === params.reviewerId) {
    return { ok: false, status: 403, error: "Reviewers cannot moderate their own listing." };
  }

  const now = new Date().toISOString();
  listing.status =
    params.action === "REQUEST_DOCUMENTS" ? "ADDITIONAL_DOCUMENTS_REQUIRED" : "REJECTED";
  listing.verified = false;
  listing.updatedAt = now;
  if (params.action === "REJECT") {
    for (const media of s.propertyMedia) {
      if (media.listingId === listing.id) {
        media.visibility = "PRIVATE_DRAFT";
      }
    }
  }

  pushNotification(
    listing.ownerId,
    params.action === "REQUEST_DOCUMENTS" ? "Additional Documents Required" : "Listing Rejected",
    `"${listing.title}" (${listing.referenceNo}): ${params.reason}`,
    "LISTING"
  );
  persistState();
  return { ok: true, listing: structuredClone(listing) };
}

// ------------------------------------------------------------------------------
// Private Property Media Management (Option C Enforced)
// ------------------------------------------------------------------------------
export function getListingMediaCount(listingId: string): number {
  return getState().propertyMedia.filter((m) => m.listingId === listingId).length;
}

export function addListingMediaRecord(record: PropertyMediaRecord): PropertyMediaRecord {
  const s = getState();
  if (record.isCover) {
    for (const m of s.propertyMedia) {
      if (m.listingId === record.listingId) {
        m.isCover = false;
      }
    }
    const listing = s.listings.find((l) => l.id === record.listingId);
    if (listing) {
      listing.coverMediaId = record.id;
    }
  }
  s.propertyMedia.push(record);
  persistState();
  return structuredClone(record);
}

export function getMediaRecordById(mediaId: string): PropertyMediaRecord | null {
  const found = getState().propertyMedia.find((m) => m.id === mediaId);
  return found ? structuredClone(found) : null;
}

export function getMediaForListingActor(
  listingId: string,
  actor: { userId: string; roles: RoleCode[] } | null
): PropertyMediaRecord[] {
  const listing = getListingForActor(listingId, actor);
  if (!listing) return [];

  const isPrivilegedOrOwner =
    actor !== null &&
    (actor.userId === listing.ownerId ||
      actor.userId === listing.creatorId ||
      actor.roles.includes("ADMIN") ||
      actor.roles.includes("SUPER_ADMIN"));

  return structuredClone(
    getState()
      .propertyMedia.filter((m) => {
        if (m.listingId !== listingId) return false;
        if (listing.status === "PUBLISHED") {
          return m.visibility === "PUBLIC_LISTING" || isPrivilegedOrOwner;
        }
        return isPrivilegedOrOwner;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder)
  );
}

export function setCoverListingMedia(params: {
  listingId: string;
  mediaId: string;
  actorUserId: string;
}): { ok: true; media: PropertyMediaRecord } | { ok: false; status: number; error: string } {
  const s = getState();
  const listing = s.listings.find((l) => l.id === params.listingId);
  if (!listing) return { ok: false, status: 404, error: "Listing not found." };
  if (listing.ownerId !== params.actorUserId && listing.creatorId !== params.actorUserId) {
    return { ok: false, status: 403, error: "Only the property owner can update cover media." };
  }
  const target = s.propertyMedia.find((m) => m.id === params.mediaId && m.listingId === params.listingId);
  if (!target) return { ok: false, status: 404, error: "Media item not found." };
  for (const m of s.propertyMedia) {
    if (m.listingId === params.listingId) m.isCover = m.id === params.mediaId;
  }
  listing.coverMediaId = target.id;
  persistState();
  return { ok: true, media: structuredClone(target) };
}

export function deleteListingMediaRecord(params: {
  listingId: string;
  mediaId: string;
  actorUserId: string;
  isAdmin?: boolean;
}): { ok: true; storagePath: string } | { ok: false; status: number; error: string } {
  const s = getState();
  const listing = s.listings.find((l) => l.id === params.listingId);
  if (!listing) return { ok: false, status: 404, error: "Listing not found." };
  if (!params.isAdmin && listing.ownerId !== params.actorUserId && listing.creatorId !== params.actorUserId) {
    return { ok: false, status: 403, error: "Only the property owner can remove media." };
  }
  const idx = s.propertyMedia.findIndex((m) => m.id === params.mediaId && m.listingId === params.listingId);
  if (idx === -1) return { ok: false, status: 404, error: "Media item not found." };
  const [removed] = s.propertyMedia.splice(idx, 1);
  if (listing.coverMediaId === removed!.id) {
    const nextCover = s.propertyMedia.find((m) => m.listingId === params.listingId);
    if (nextCover) {
      nextCover.isCover = true;
      listing.coverMediaId = nextCover.id;
    } else {
      listing.coverMediaId = null;
    }
  }
  persistState();
  return { ok: true, storagePath: removed!.storagePath };
}

export function toggleWishlist(userId: string, listingId: string): { saved: boolean; wishlistIds: string[] } {
  const s = getState();
  const current = new Set(s.wishlists.get(userId) ?? []);
  let saved = false;
  if (current.has(listingId)) {
    current.delete(listingId);
    saved = false;
  } else {
    current.add(listingId);
    saved = true;
  }
  const wishlistIds = Array.from(current);
  s.wishlists.set(userId, wishlistIds);
  persistState();
  return { saved, wishlistIds };
}

export function addContactCredits(userId: string, credits: number, planName: string): PublicUser | null {
  const s = getState();
  const user = findUserById(userId);
  if (!user) return null;
  user.contactCredits += credits;
  s.creditTransactions.push({
    id: `crd_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    delta: credits,
    balanceAfter: user.contactCredits,
    reason: `Credit pack purchase: ${planName}`,
    referenceId: null,
    createdAt: new Date().toISOString(),
  });
  pushNotification(
    userId,
    "Contact Credits Added",
    `+${credits} contact credits added (${planName}). Available balance: ${user.contactCredits}.`,
    "CREDITS"
  );
  persistState();
  return toPublicUser(user);
}

export function unlockListingContact(
  userId: string,
  listingId: string
):
  | { ok: true; alreadyUnlocked: boolean; contactCredits: number; unlockedListingIds: string[] }
  | { ok: false; status: number; code: string; error: string } {
  const s = getState();
  const user = findUserById(userId);
  if (!user) return { ok: false, status: 404, code: "USER_NOT_FOUND", error: "User not found." };

  const listing = s.listings.find((l) => l.id === listingId && l.status === "PUBLISHED");
  if (!listing) {
    return { ok: false, status: 404, code: "LISTING_NOT_AVAILABLE", error: "Published listing not found." };
  }

  const unlocked = new Set(s.unlockedContacts.get(userId) ?? []);
  if (unlocked.has(listingId)) {
    return {
      ok: true,
      alreadyUnlocked: true,
      contactCredits: user.contactCredits,
      unlockedListingIds: Array.from(unlocked),
    };
  }

  if (user.contactCredits <= 0) {
    return {
      ok: false,
      status: 402,
      code: "NO_CREDITS",
      error: "No contact credits remaining. Please purchase a credit pack.",
    };
  }

  user.contactCredits -= 1;
  unlocked.add(listingId);
  const unlockedListingIds = Array.from(unlocked);
  s.unlockedContacts.set(userId, unlockedListingIds);
  s.creditTransactions.push({
    id: `crd_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    delta: -1,
    balanceAfter: user.contactCredits,
    reason: `Contact unlocked for ${listing.referenceNo}`,
    referenceId: listingId,
    createdAt: new Date().toISOString(),
  });
  persistState();

  return {
    ok: true,
    alreadyUnlocked: false,
    contactCredits: user.contactCredits,
    unlockedListingIds,
  };
}

export function getListingMessagesForUser(userId: string, listingId: string): ListingMessageRecord[] {
  return [...(getState().messages.get(`${userId}:${listingId}`) ?? [])];
}

export function addListingMessageForUser(
  userId: string,
  listingId: string,
  text: string,
  listing: PropertyListingRecord
): { ok: true; messages: ListingMessageRecord[] } | { ok: false; status: number; error: string } {
  const s = getState();
  const user = findUserById(userId);
  if (!user) return { ok: false, status: 401, error: "User not found." };
  const unlocked = s.unlockedContacts.get(userId) ?? [];
  if (!unlocked.includes(listingId) && listing.ownerId !== userId) {
    return { ok: false, status: 403, error: "Unlock the owner contact first to start messaging." };
  }

  const key = `${userId}:${listingId}`;
  const existing = s.messages.get(key) ?? [];
  const now = new Date().toISOString();
  const buyerMsg: ListingMessageRecord = {
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    senderRole: "BUYER",
    senderName: user.fullName,
    text,
    createdAt: now,
  };
  const next = [...existing, buyerMsg];
  if (existing.length === 0) {
    next.push({
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      senderRole: "OWNER_VERIFIED",
      senderName: listing.ownerName,
      text: `Thanks for reaching out about "${listing.title}". Let me know your preferred visit slot.`,
      createdAt: now,
    });
  }
  s.messages.set(key, next);
  pushNotification(userId, "Message Sent", `Your enquiry for "${listing.title}" was recorded.`, "MESSAGE");
  persistState();
  return { ok: true, messages: next };
}

export function getUserVisits(userId: string): VisitRecord[] {
  return getState().visits.filter((v) => v.userId === userId);
}

export function createVisit(
  userId: string,
  input: {
    listingId: string;
    listingTitle: string;
    date: string;
    timeSlot: string;
    visitType: "IN_PERSON" | "VIDEO_TOUR";
    notes?: string;
  }
): VisitRecord {
  const visit: VisitRecord = {
    id: `vis_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    listingId: input.listingId,
    listingTitle: input.listingTitle,
    date: input.date,
    timeSlot: input.timeSlot,
    visitType: input.visitType,
    notes: input.notes ?? "",
    status: "CONFIRMED",
    createdAt: new Date().toISOString(),
  };
  getState().visits.unshift(visit);
  pushNotification(
    userId,
    "Visit Scheduled",
    `${visit.visitType === "VIDEO_TOUR" ? "Video tour" : "In-person visit"} on ${visit.date} (${visit.timeSlot}) for "${visit.listingTitle}".`,
    "VISIT"
  );
  persistState();
  return visit;
}

export function getUserAgreements(userId: string): AgreementRecord[] {
  return getState().agreements.filter((a) => a.userId === userId);
}

export function createAgreementDraft(
  userId: string,
  input: {
    listingId: string;
    listingTitle: string;
    ownerName: string;
    agreementType: "RENT" | "SALE";
    moveInDate: string;
    durationMonths: number;
    notes?: string;
  }
): AgreementRecord {
  const agreement: AgreementRecord = {
    id: `agr_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    listingId: input.listingId,
    listingTitle: input.listingTitle,
    ownerName: input.ownerName,
    agreementType: input.agreementType,
    moveInDate: input.moveInDate,
    durationMonths: input.durationMonths,
    notes: input.notes ?? "",
    status: "DRAFT_READY",
    legalExecutionNotice: "Draft prepared only. Not legally executed or registered until signed by all verified parties.",
    createdAt: new Date().toISOString(),
  };
  getState().agreements.unshift(agreement);
  pushNotification(
    userId,
    "Agreement Draft Prepared",
    `Draft prepared for "${agreement.listingTitle}" starting ${agreement.moveInDate}.`,
    "AGREEMENT"
  );
  persistState();
  return agreement;
}

export function getUserNotifications(userId: string): NotificationRecord[] {
  return [...(getState().notifications.get(userId) ?? [])];
}

export function markUserNotificationsRead(userId: string): NotificationRecord[] {
  const s = getState();
  const updated = (s.notifications.get(userId) ?? []).map((n) => ({ ...n, read: true }));
  s.notifications.set(userId, updated);
  persistState();
  return updated;
}
