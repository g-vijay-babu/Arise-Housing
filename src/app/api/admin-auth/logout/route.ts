import { NextResponse, type NextRequest } from "next/server";
import { resolveAuthenticatedContext } from "@/lib/auth/guards";
import { clearSessionCookie } from "@/lib/auth/session";
import { revokeSessionById } from "@/lib/store/platform-store";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const portal = body?.portalType === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";

  const ctx = await resolveAuthenticatedContext(req, portal);
  if (ctx) {
    revokeSessionById(ctx.session.id, "Privileged portal logout");
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, portal);
  return res;
}
