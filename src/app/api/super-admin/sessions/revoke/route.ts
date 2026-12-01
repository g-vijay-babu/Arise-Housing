import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { suspendPrivilegedAccount } from "@/lib/store/platform-store";

const RevokeSchema = z.object({
  targetUserId: z.string().min(1),
  reason: z.string().trim().min(3),
});

export async function POST(req: NextRequest) {
  const auth = await requirePrivilegedPortal(req, "SUPER_ADMIN", {
    requireRecentReauthMs: 10 * 60 * 1000,
  });
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = RevokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid revocation request." },
      { status: 400 }
    );
  }

  const outcome = suspendPrivilegedAccount({
    actorUserId: auth.ctx.user.id,
    targetUserId: parsed.data.targetUserId,
    reason: parsed.data.reason,
  });

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }

  return NextResponse.json({ ok: true, revokedSessions: outcome.revokedSessions });
}
