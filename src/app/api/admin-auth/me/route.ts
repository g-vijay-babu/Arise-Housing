import { NextResponse, type NextRequest } from "next/server";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { findPublicUserById } from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  const portalParam = req.nextUrl.searchParams.get("portal") === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN";
  const auth = await requirePrivilegedPortal(req, portalParam);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    authenticated: true,
    portalType: portalParam,
    mfaLevel: auth.ctx.session.mfaLevel,
    mfaVerifiedAt: auth.ctx.session.mfaVerifiedAt,
    reauthVerifiedAt: auth.ctx.session.reauthVerifiedAt,
    user: findPublicUserById(auth.ctx.user.id),
  });
}
