import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { reviewListingByAdmin } from "@/lib/store/platform-store";

const ReviewActionSchema = z.object({
  action: z.enum(["REQUEST_DOCUMENTS", "REJECT"]),
  reason: z.string().trim().min(5, "Please provide a clear review note (at least 5 characters).").max(500),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let auth = await requirePrivilegedPortal(req, "ADMIN");
  if (!auth.ok) {
    auth = await requirePrivilegedPortal(req, "SUPER_ADMIN");
  }
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ReviewActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const result = reviewListingByAdmin({
    reviewerId: auth.ctx.user.id,
    listingId: id,
    action: parsed.data.action,
    reason: parsed.data.reason,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ listing: result.listing });
}
