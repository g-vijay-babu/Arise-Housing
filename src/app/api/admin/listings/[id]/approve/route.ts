import { NextResponse, type NextRequest } from "next/server";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { approveAndPublishListing } from "@/lib/store/platform-store";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // Accept either ADMIN or SUPER_ADMIN portal session with verified MFA
  let auth = await requirePrivilegedPortal(req, "ADMIN");
  if (!auth.ok) {
    auth = await requirePrivilegedPortal(req, "SUPER_ADMIN");
  }
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = approveAndPublishListing({
    reviewerId: auth.ctx.user.id,
    listingId: id,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ listing: result.listing });
}
