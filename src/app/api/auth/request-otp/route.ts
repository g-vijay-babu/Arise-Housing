import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  createSalt,
  deliverOtp,
  generateOtpCode,
  hashIpAddress,
  hashOtp,
  maskIdentifier,
  normalizeIdentifier,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
} from "@/lib/crypto/otp";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  createPublicOtpChallenge,
  findUserByIdentifier,
  getRecentPublicOtpChallenges,
  listAllCountries,
} from "@/lib/store/platform-store";
import { resolveEnabledRegion } from "@/modules/countries/service";

const RequestOtpSchema = z.object({
  channel: z.enum(["phone", "gmail", "email"]),
  identifier: z.string().min(3, "Contact detail is required."),
  userType: z.enum(["OWNER", "TENANT_BUYER"]),
  mode: z.enum(["signup", "login"]),
  fullName: z.string().trim().optional(),
  countryCode: z.string().min(2),
  cityId: z.string().min(2),
});

export async function POST(req: NextRequest) {
  const ipHash = hashIpAddress(req.headers.get("x-forwarded-for")) ?? "local";
  const rl = checkRateLimit(`otp:ip:${ipHash}`, 25, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many OTP requests. Please try again later." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = RequestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  const { channel, identifier, userType, mode, fullName, countryCode, cityId } = parsed.data;
  const resolved = resolveEnabledRegion(listAllCountries(), countryCode, cityId);
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error, code: resolved.code },
      { status: resolved.code === "COUNTRY_DISABLED" ? 403 : 400 }
    );
  }

  if (mode === "signup" && (!fullName || fullName.trim().length < 2)) {
    return NextResponse.json(
      { error: "Please enter your full name to sign up." },
      { status: 400 }
    );
  }

  const normalized = normalizeIdentifier(channel, identifier, resolved.region.dialCode);
  if (!normalized.ok) {
    return NextResponse.json({ error: normalized.error }, { status: 400 });
  }

  const existingUser = findUserByIdentifier(channel, normalized.value);
  const expectedRole = userType === "OWNER" ? "OWNER" : "BUYER_TENANT";

  if (mode === "signup" && existingUser && existingUser.roles.includes(expectedRole)) {
    return NextResponse.json(
      {
        error: `An account with this ${channel === "phone" ? "phone number" : "Gmail/email"} already exists. Please switch to Login.`,
        code: "ACCOUNT_EXISTS",
      },
      { status: 409 }
    );
  }

  if (mode === "login" && !existingUser) {
    return NextResponse.json(
      {
        error: `No account found for this ${channel === "phone" ? "phone number" : "Gmail/email"}. Please Sign Up first.`,
        code: "ACCOUNT_NOT_FOUND",
      },
      { status: 404 }
    );
  }

  const recentChallenges = getRecentPublicOtpChallenges(normalized.value, 15 * 60 * 1000);
  if (recentChallenges.length >= 8) {
    return NextResponse.json(
      { error: "Too many OTP requests. Please try again later." },
      { status: 429 }
    );
  }

  const latest = recentChallenges[recentChallenges.length - 1];
  if (latest) {
    const elapsedMs = Date.now() - new Date(latest.createdAt).getTime();
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      return NextResponse.json(
        {
          error: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
          retryAfterSeconds,
        },
        { status: 429 }
      );
    }
  }

  const code = generateOtpCode();
  const salt = createSalt();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  const challenge = createPublicOtpChallenge({
    id: `otp_${crypto.randomUUID()}`,
    identifier: normalized.value,
    channel,
    userType,
    mode,
    fullName: mode === "signup" ? fullName?.trim() ?? null : existingUser?.fullName ?? null,
    countryCode: resolved.region.countryCode,
    cityId: resolved.region.cityId,
    otpHash: hashOtp(code, salt),
    salt,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt: expiresAt.toISOString(),
    createdAt: now.toISOString(),
    consumedAt: null,
    invalidatedAt: null,
  });

  const delivery = await deliverOtp({
    channel,
    identifier: normalized.value,
    code,
    purpose: "PUBLIC_AUTH",
  });

  return NextResponse.json({
    challengeId: challenge.id,
    channel,
    normalizedIdentifier: normalized.value,
    maskedIdentifier: maskIdentifier(channel, normalized.value),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    resendAfterSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    deliveredVia: delivery.deliveredVia,
    ...(delivery.devOtpPreview ? { devOtpPreview: delivery.devOtpPreview } : {}),
  });
}
