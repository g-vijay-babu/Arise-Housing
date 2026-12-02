import { NextResponse, type NextRequest } from "next/server";
import { resolveAuthenticatedContext } from "@/lib/auth/guards";
import { clearSessionCookie } from "@/lib/auth/session";
import { revokeSessionById } from "@/lib/store/platform-store";

export async function POST(req: NextRequest) {
  const ctx = await resolveAuthenticatedContext(req, "PUBLIC");
  if (ctx) {
    revokeSessionById(ctx.session.id, "User logged out");
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, "PUBLIC");
  return res;
}
