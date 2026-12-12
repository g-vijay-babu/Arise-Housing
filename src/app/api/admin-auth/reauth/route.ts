import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { updateUserSession, verifyUserTotpForReauth } from "@/lib/store/platform-store";

const ReauthSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Valid 6-digit TOTP code required."),
});

export async function POST(req: NextRequest) {
  const auth = await requirePrivilegedPortal(req, "SUPER_ADMIN");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ReauthSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid TOTP code." },
      { status: 400 }
    );
  }

  const ok = verifyUserTotpForReauth(auth.ctx.user.id, parsed.data.code);
  if (!ok) {
    return NextResponse.json({ error: "Invalid or reused TOTP code." }, { status: 403 });
  }

  const nowIso = new Date().toISOString();
  updateUserSession(auth.ctx.session.id, { reauthVerifiedAt: nowIso });
  return NextResponse.json({ ok: true, reauthVerifiedAt: nowIso });
}
