import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import type { MfaLevel, PortalScope, UserSessionRecord } from "@/types/domain";

export const PUBLIC_SESSION_COOKIE = "arise_session";
export const ADMIN_SESSION_COOKIE = "arise_admin_session";
export const SUPER_ADMIN_SESSION_COOKIE = "arise_super_admin_session";

const PUBLIC_TTL_SECONDS = 7 * 24 * 60 * 60;
const ADMIN_TTL_SECONDS = Number(process.env.ADMIN_SESSION_TTL_SECONDS || 8 * 60 * 60);
const SUPER_ADMIN_TTL_SECONDS = Number(process.env.SUPER_ADMIN_SESSION_TTL_SECONDS || 4 * 60 * 60);

let devEphemeralJwtSecret: Uint8Array | null = null;

function getJwtSecretKey(): Uint8Array {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32 && !configured.startsWith("replace-with-")) {
    return new TextEncoder().encode(configured);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be at least 32 characters in production.");
  }
  if (!devEphemeralJwtSecret) {
    // Deterministic per process; overridden by env in production
    devEphemeralJwtSecret = new TextEncoder().encode("arise-global-properties-dev-session-secret-2026-phase1");
  }
  return devEphemeralJwtSecret;
}

export interface SessionTokenClaims {
  sessionId: string;
  userId: string;
  portalScope: PortalScope;
  mfaLevel: MfaLevel;
}

export function getCookieNameForScope(scope: PortalScope): string {
  if (scope === "SUPER_ADMIN") return SUPER_ADMIN_SESSION_COOKIE;
  if (scope === "ADMIN") return ADMIN_SESSION_COOKIE;
  return PUBLIC_SESSION_COOKIE;
}

export function getTtlSecondsForScope(scope: PortalScope): number {
  if (scope === "SUPER_ADMIN") return SUPER_ADMIN_TTL_SECONDS;
  if (scope === "ADMIN") return ADMIN_TTL_SECONDS;
  return PUBLIC_TTL_SECONDS;
}

export async function signSessionJwt(claims: SessionTokenClaims): Promise<{ token: string; expiresAt: string }> {
  const ttlSeconds = getTtlSecondsForScope(claims.portalScope);
  const expiresAtDate = new Date(Date.now() + ttlSeconds * 1000);
  const token = await new SignJWT({
    sid: claims.sessionId,
    scope: claims.portalScope,
    mfa: claims.mfaLevel,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuedAt()
    .setExpirationTime(expiresAtDate)
    .sign(getJwtSecretKey());

  return { token, expiresAt: expiresAtDate.toISOString() };
}

export async function verifySessionJwt(token: string | undefined | null): Promise<SessionTokenClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.sid !== "string" || typeof payload.scope !== "string") {
      return null;
    }
    return {
      sessionId: payload.sid,
      userId: payload.sub,
      portalScope: payload.scope as PortalScope,
      mfaLevel: (payload.mfa as MfaLevel) ?? "NONE",
    };
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: NextRequest | Request, preferredScope?: PortalScope): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  if ("cookies" in req && typeof req.cookies?.get === "function") {
    if (preferredScope) {
      return req.cookies.get(getCookieNameForScope(preferredScope))?.value ?? null;
    }
    return req.cookies.get(PUBLIC_SESSION_COOKIE)?.value ?? null;
  }
  const cookieHeader = req.headers.get("cookie") || "";
  const cookieName = preferredScope ? getCookieNameForScope(preferredScope) : PUBLIC_SESSION_COOKIE;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === cookieName) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

export async function getTokenFromServerCookies(scope: PortalScope = "PUBLIC"): Promise<string | null> {
  const store = await cookies();
  return store.get(getCookieNameForScope(scope))?.value ?? null;
}

export function attachSessionCookie(
  res: NextResponse,
  req: NextRequest | Request,
  scope: PortalScope,
  token: string,
  expiresAtIso: string
): void {
  const proto = req.headers.get("x-forwarded-proto");
  const isHttps = proto === "https" || process.env.NODE_ENV === "production";
  res.cookies.set(getCookieNameForScope(scope), token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: scope === "PUBLIC" ? "lax" : "strict",
    path: "/",
    expires: new Date(expiresAtIso),
  });
}

export function clearSessionCookie(res: NextResponse, scope: PortalScope): void {
  res.cookies.set(getCookieNameForScope(scope), "", {
    httpOnly: true,
    path: "/",
    expires: new Date(0),
  });
}

export function isSessionActive(record: UserSessionRecord | null): boolean {
  if (!record) return false;
  if (record.revokedAt) return false;
  return new Date(record.expiresAt).getTime() > Date.now();
}
