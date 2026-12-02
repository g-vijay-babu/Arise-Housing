import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { deliverOtp, hashIpAddress } from "@/lib/crypto/otp";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { issueAdminFallbackOtp } from "@/lib/store/platform-store";

const FallbackOtpSchema = z.object({
  challengeId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const ipHash = hashIpAddress(req.headers.get("x-forwarded-for")) ?? "local";
  const rl = checkRateLimit(`admin-fallback-otp:${ipHash}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = FallbackOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "challengeId is required." }, { status: 400 });
  }

  // Sends ONLY to pre-verified email on file (never accepts a user-supplied destination)
  const issued = issueAdminFallbackOtp({
    challengeId: parsed.data.challengeId,
    ipHash,
  });

  if (!issued.ok) {
    return NextResponse.json({ error: issued.error }, { status: issued.status });
  }

  const delivery = await deliverOtp({
    channel: "email",
    identifier: issued.email,
    code: issued.internalCodeForDelivery,
    purpose: "ADMIN_MFA_FALLBACK",
  });

  return NextResponse.json({
    sent: true,
    maskedDestination: issued.maskedDestination,
    expiresAt: issued.expiresAt,
    deliveredVia: delivery.deliveredVia,
  });
}
