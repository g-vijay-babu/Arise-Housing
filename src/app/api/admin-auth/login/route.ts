import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hashIpAddress } from "@/lib/crypto/otp";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { startPrivilegedLoginChallenge } from "@/lib/store/platform-store";

const AdminLoginSchema = z.object({
  email: z.string().email("Valid email is required."),
  password: z.string().min(1, "Password is required."),
  portalType: z.enum(["ADMIN", "SUPER_ADMIN"]),
});

export async function POST(req: NextRequest) {
  const ipHash = hashIpAddress(req.headers.get("x-forwarded-for")) ?? "local";
  const rl = checkRateLimit(`admin-login:${ipHash}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait before retrying.", code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = AdminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid login request." },
      { status: 400 }
    );
  }

  // Step 1 verifies password and issues ONLY an MFA challenge (never a session).
  const result = await startPrivilegedLoginChallenge({
    email: parsed.data.email,
    password: parsed.data.password,
    portalType: parsed.data.portalType,
    ipHash,
    userAgent: req.headers.get("user-agent"),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error, code: result.code }, { status: result.status });
  }

  return NextResponse.json({
    mfaRequired: true,
    challengeId: result.challengeId,
    expiresAt: result.expiresAt,
    availableMethods: result.availableMethods,
  });
}
