import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { attachSessionCookie, getTtlSecondsForScope, signSessionJwt } from "@/lib/auth/session";
import { hashIpAddress } from "@/lib/crypto/otp";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  createUserSession,
  updateUserSession,
  verifyPrivilegedMfaChallenge,
} from "@/lib/store/platform-store";

const VerifyMfaSchema = z.object({
  challengeId: z.string().min(1),
  portalType: z.enum(["ADMIN", "SUPER_ADMIN"]),
  method: z.enum(["TOTP", "EMAIL_OTP", "RECOVERY_CODE"]),
  code: z.string().min(4, "Verification code is required."),
});

export async function POST(req: NextRequest) {
  const ipHash = hashIpAddress(req.headers.get("x-forwarded-for")) ?? "local";
  const rl = checkRateLimit(`admin-mfa:${ipHash}`, 20, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many MFA verification attempts.", code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = VerifyMfaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid MFA submission." },
      { status: 400 }
    );
  }

  const result = verifyPrivilegedMfaChallenge({
    challengeId: parsed.data.challengeId,
    portalType: parsed.data.portalType,
    method: parsed.data.method,
    code: parsed.data.code,
    ipHash,
    userAgent: req.headers.get("user-agent"),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error, code: result.code }, { status: result.status });
  }

  const nowIso = new Date().toISOString();
  const ttlMs = getTtlSecondsForScope(result.portalType) * 1000;
  const sessionRecord = createUserSession({
    userId: result.user.id,
    portalScope: result.portalType,
    mfaVerifiedAt: nowIso,
    mfaLevel: result.mfaLevel,
    reauthVerifiedAt: nowIso,
    expiresAt: new Date(Date.now() + ttlMs).toISOString(),
    ipHash,
    userAgent: req.headers.get("user-agent"),
  });

  const { token, expiresAt } = await signSessionJwt({
    sessionId: sessionRecord.id,
    userId: result.user.id,
    portalScope: result.portalType,
    mfaLevel: result.mfaLevel,
  });
  updateUserSession(sessionRecord.id, { expiresAt });

  const res = NextResponse.json({
    authenticated: true,
    portalType: result.portalType,
    mfaLevel: result.mfaLevel,
    user: result.user,
    token,
    expiresAt,
  });
  attachSessionCookie(res, req, result.portalType, token, expiresAt);
  return res;
}
