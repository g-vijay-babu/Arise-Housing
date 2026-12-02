import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { createPrivilegedAdminAccount } from "@/lib/store/platform-store";

const CreateAdminSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(2),
  password: z.string().min(12, "Admin password must be at least 12 characters."),
  portalType: z.enum(["ADMIN", "SUPER_ADMIN"]).default("ADMIN"),
});

export async function POST(req: NextRequest) {
  const auth = await requirePrivilegedPortal(req, "SUPER_ADMIN", {
    requireRecentReauthMs: 10 * 60 * 1000,
  });
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = CreateAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid admin creation request." },
      { status: 400 }
    );
  }

  const created = await createPrivilegedAdminAccount({
    actorUserId: auth.ctx.user.id,
    email: parsed.data.email,
    fullName: parsed.data.fullName,
    password: parsed.data.password,
    portalType: parsed.data.portalType,
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: created.status });
  }

  return NextResponse.json(
    {
      userId: created.userId,
      email: created.email,
      portalType: parsed.data.portalType,
      otpAuthUri: created.otpAuthUri,
      recoveryCodes: created.recoveryCodes,
    },
    { status: 201 }
  );
}
