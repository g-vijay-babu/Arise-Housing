import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { attachSessionCookie, signSessionJwt } from "@/lib/auth/session";
import { hashIpAddress, verifyOtpHash } from "@/lib/crypto/otp";
import {
  consumePublicOtpChallenge,
  createUserSession,
  findPublicOtpChallenge,
  incrementPublicOtpAttempts,
  listAllCountries,
  updateUserSession,
  upsertUserFromOtp,
} from "@/lib/store/platform-store";
import { resolveEnabledRegion } from "@/modules/countries/service";

const VerifyOtpSchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/, "Please enter the 6-digit verification code."),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = VerifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid code." },
      { status: 400 }
    );
  }

  const challenge = findPublicOtpChallenge(parsed.data.challengeId);
  if (!challenge) {
    return NextResponse.json(
      { error: "Verification session not found. Request a new OTP." },
      { status: 404 }
    );
  }
  if (challenge.consumedAt) {
    return NextResponse.json({ error: "This OTP has already been used." }, { status: 400 });
  }
  if (challenge.invalidatedAt) {
    return NextResponse.json({ error: "This OTP was invalidated by a newer request." }, { status: 400 });
  }
  if (new Date(challenge.expiresAt).getTime() < Date.now()) {
    return NextResponse.json(
      { error: "This OTP has expired. Please request a new code." },
      { status: 400 }
    );
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    return NextResponse.json(
      { error: "Maximum attempts exceeded. Request a new OTP." },
      { status: 429 }
    );
  }

  const isMatch = verifyOtpHash(parsed.data.code, challenge.salt, challenge.otpHash);
  if (!isMatch) {
    const updated = incrementPublicOtpAttempts(challenge.id);
    const remaining = Math.max(
      0,
      challenge.maxAttempts - (updated?.attempts ?? challenge.attempts + 1)
    );
    return NextResponse.json(
      {
        error:
          remaining > 0
            ? `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
            : "Maximum attempts exceeded. Please request a new OTP.",
      },
      { status: 400 }
    );
  }

  const resolved = resolveEnabledRegion(
    listAllCountries(),
    challenge.countryCode,
    challenge.cityId
  );
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error, code: resolved.code },
      { status: resolved.code === "COUNTRY_DISABLED" ? 403 : 400 }
    );
  }

  consumePublicOtpChallenge(challenge.id);

  const publicUser = upsertUserFromOtp({
    channel: challenge.channel,
    identifier: challenge.identifier,
    userType: challenge.userType,
    fullName: challenge.fullName,
    countryCode: resolved.region.countryCode,
    countryName: resolved.region.countryName,
    cityId: resolved.region.cityId,
    cityName: resolved.region.cityName,
  });

  const provisionalExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const sessionRecord = createUserSession({
    userId: publicUser.id,
    portalScope: "PUBLIC",
    mfaVerifiedAt: new Date().toISOString(),
    mfaLevel: "OTP",
    reauthVerifiedAt: null,
    expiresAt: provisionalExpiry,
    ipHash: hashIpAddress(req.headers.get("x-forwarded-for")),
    userAgent: req.headers.get("user-agent"),
  });

  const { token, expiresAt } = await signSessionJwt({
    sessionId: sessionRecord.id,
    userId: publicUser.id,
    portalScope: "PUBLIC",
    mfaLevel: "OTP",
  });
  updateUserSession(sessionRecord.id, { expiresAt });

  const res = NextResponse.json({ user: publicUser, token, expiresAt });
  attachSessionCookie(res, req, "PUBLIC", token, expiresAt);
  return res;
}
