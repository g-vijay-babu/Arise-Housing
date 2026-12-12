import { NextResponse, type NextRequest } from "next/server";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { getAdminReviewListings } from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  let auth = await requirePrivilegedPortal(req, "ADMIN");
  if (!auth.ok) {
    auth = await requirePrivilegedPortal(req, "SUPER_ADMIN");
  }
  if (!auth.ok) return auth.response;

  const statusFilter = req.nextUrl.searchParams.get("status") || "ALL";
  const all = getAdminReviewListings();
  const listings =
    statusFilter === "PENDING"
      ? all.filter((l) => l.status !== "PUBLISHED" && l.status !== "WITHDRAWN")
      : statusFilter !== "ALL"
      ? all.filter((l) => l.status === statusFilter)
      : all;

  return NextResponse.json({ listings, count: listings.length });
}
