import { NextResponse, type NextRequest } from "next/server";
import {
  extractTokenFromRequest,
  getTokenFromServerCookies,
  isSessionActive,
  verifySessionJwt,
} from "@/lib/auth/session";
import {
  findUserById,
  getSessionRecord,
  type InternalUserRecord,
} from "@/lib/store/platform-store";
import { assertPrivilegedPortalSession, AuthorizationError } from "@/modules/auth-rbac/rbac";
import type { AdminPortalType, PortalScope, UserSessionRecord } from "@/types/domain";

export interface AuthenticatedContext {
  user: InternalUserRecord;
  session: UserSessionRecord;
}

export async function resolveAuthenticatedFromToken(
  token: string | null | undefined
): Promise<AuthenticatedContext | null> {
  const claims = await verifySessionJwt(token);
  if (!claims) return null;

  const session = getSessionRecord(claims.sessionId);
  if (!isSessionActive(session) || !session || session.userId !== claims.userId) {
    return null;
  }

  const user = findUserById(claims.userId);
  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  return { user, session };
}

export async function resolveServerActorFromCookies(): Promise<AuthenticatedContext | null> {
  for (const scope of ["PUBLIC", "ADMIN", "SUPER_ADMIN"] as const) {
    const token = await getTokenFromServerCookies(scope);
    const ctx = await resolveAuthenticatedFromToken(token);
    if (ctx) return ctx;
  }
  return null;
}

export async function resolveAuthenticatedContext(
  req: NextRequest | Request,
  preferredScope: PortalScope = "PUBLIC"
): Promise<AuthenticatedContext | null> {
  const token = extractTokenFromRequest(req, preferredScope);
  return resolveAuthenticatedFromToken(token);
}

export async function requirePublicUser(
  req: NextRequest | Request
): Promise<{ ok: true; ctx: AuthenticatedContext } | { ok: false; response: NextResponse }> {
  const ctx = await resolveAuthenticatedContext(req, "PUBLIC");
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  return { ok: true, ctx };
}

export async function requirePrivilegedPortal(
  req: NextRequest | Request,
  portalType: AdminPortalType,
  options?: { requireRecentReauthMs?: number }
): Promise<{ ok: true; ctx: AuthenticatedContext } | { ok: false; response: NextResponse }> {
  const ctx = await resolveAuthenticatedContext(req, portalType);
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Privileged authentication required.", code: "UNAUTHENTICATED" },
        { status: 401 }
      ),
    };
  }

  try {
    assertPrivilegedPortalSession({
      roles: ctx.user.roles,
      session: ctx.session,
      requiredPortal: portalType,
      requireRecentReauthMs: options?.requireRecentReauthMs,
    });
    return { ok: true, ctx };
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return {
        ok: false,
        response: NextResponse.json({ error: err.message, code: err.code }, { status: err.status }),
      };
    }
    return {
      ok: false,
      response: NextResponse.json({ error: "Access denied." }, { status: 403 }),
    };
  }
}
