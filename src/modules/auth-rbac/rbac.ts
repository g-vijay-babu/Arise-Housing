import type { AdminPortalType, PortalScope, RoleCode, UserSessionRecord } from "@/types/domain";

export type PermissionCode =
  | "platform.countries.activate"
  | "platform.admins.manage"
  | "platform.security.manage"
  | "platform.audit.read_all"
  | "platform.settings.write"
  | "listings.review"
  | "users.manage"
  | "complaints.manage"
  | "credits.manage"
  | "cases.read_assigned"
  | "cases.recommend"
  | "cases.legal_review"
  | "listings.create_draft"
  | "representatives.authorise"
  | "listings.discover_published"
  | "marketplace.engage"
  | "listings.act_within_scope";

export const ROLE_PERMISSION_MAP: Record<RoleCode, readonly PermissionCode[]> = {
  SUPER_ADMIN: [
    "platform.countries.activate",
    "platform.admins.manage",
    "platform.security.manage",
    "platform.audit.read_all",
    "platform.settings.write",
    "listings.review",
    "users.manage",
    "complaints.manage",
    "credits.manage",
  ],
  ADMIN: [
    "listings.review",
    "users.manage",
    "complaints.manage",
    "credits.manage",
  ],
  VERIFICATION_OFFICER: ["cases.read_assigned", "cases.recommend"],
  LEGAL_REVIEWER: ["cases.read_assigned", "cases.legal_review"],
  OWNER: ["listings.create_draft", "representatives.authorise"],
  BUYER_TENANT: ["listings.discover_published", "marketplace.engage"],
  REPRESENTATIVE: ["listings.act_within_scope"],
};

export function hasRole(roles: readonly RoleCode[], target: RoleCode): boolean {
  return roles.includes(target);
}

export function hasPermission(roles: readonly RoleCode[], permission: PermissionCode): boolean {
  return roles.some((role) => ROLE_PERMISSION_MAP[role]?.includes(permission) ?? false);
}

export class AuthorizationError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 403, code = "FORBIDDEN") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function assertPermission(
  roles: readonly RoleCode[],
  permission: PermissionCode,
  message = "You do not have permission to perform this action."
): void {
  if (!hasPermission(roles, permission)) {
    throw new AuthorizationError(message, 403, "PERMISSION_DENIED");
  }
}

export function assertPrivilegedPortalSession(params: {
  roles: readonly RoleCode[];
  session: UserSessionRecord | null;
  requiredPortal: AdminPortalType;
  requireRecentReauthMs?: number;
}): void {
  const { roles, session, requiredPortal, requireRecentReauthMs } = params;
  if (!session) {
    throw new AuthorizationError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  if (session.revokedAt) {
    throw new AuthorizationError("Session has been revoked.", 401, "SESSION_REVOKED");
  }
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    throw new AuthorizationError("Session has expired.", 401, "SESSION_EXPIRED");
  }

  // Enforce strict portal separation and mandatory MFA
  const requiredRole: RoleCode = requiredPortal === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";
  const expectedScope: PortalScope = requiredPortal === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";

  if (!hasRole(roles, requiredRole)) {
    throw new AuthorizationError(
      requiredPortal === "SUPER_ADMIN"
        ? "Super Administrator privileges are required."
        : "Administrator privileges are required.",
      403,
      "ROLE_FORBIDDEN"
    );
  }

  if (session.portalScope !== expectedScope) {
    throw new AuthorizationError(
      `Session was not issued for the ${requiredPortal} portal.`,
      403,
      "PORTAL_SCOPE_MISMATCH"
    );
  }

  if (!session.mfaVerifiedAt || session.mfaLevel === "NONE" || session.mfaLevel === "OTP") {
    throw new AuthorizationError(
      "Fresh multi-factor authentication is mandatory for administrative access.",
      403,
      "MFA_REQUIRED"
    );
  }

  if (requireRecentReauthMs != null) {
    const reauthTs = session.reauthVerifiedAt ? new Date(session.reauthVerifiedAt).getTime() : 0;
    if (!reauthTs || Date.now() - reauthTs > requireRecentReauthMs) {
      throw new AuthorizationError(
        "Fresh MFA re-authentication is required for this critical action.",
        403,
        "REAUTH_REQUIRED"
      );
    }
  }
}
