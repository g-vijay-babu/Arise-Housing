import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "arise_session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function getSecretKey() {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET environment variable must be set in production.");
  }
  return new TextEncoder().encode("arise-global-homes-dev-session-secret-key-2026");
}

export async function createSessionToken(payload) {
  const expiresAtDate = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const token = await new SignJWT({
    activeUserType: payload.activeUserType,
    countryCode: payload.countryCode,
    cityId: payload.cityId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(expiresAtDate)
    .sign(getSecretKey());

  return { token, expiresAt: expiresAtDate.toISOString() };
}

export async function verifySessionToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub) return null;
    return {
      userId: payload.sub,
      activeUserType: payload.activeUserType,
      countryCode: String(payload.countryCode ?? ""),
      cityId: String(payload.cityId ?? ""),
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(res, req, token, expiresAtIso) {
  const isHttps =
    req.secure || req.headers["x-forwarded-proto"] === "https";
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    path: "/",
    expires: new Date(expiresAtIso),
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
}

export async function getSessionFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    const verified = await verifySessionToken(bearerToken);
    if (verified) return verified;
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  return verifySessionToken(cookieToken);
}
