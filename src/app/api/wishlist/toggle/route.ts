import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import { toggleWishlist } from "@/lib/store/platform-store";

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to save to wishlist." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const listingId = String(body?.listingId || "");
  if (!listingId) {
    return NextResponse.json({ error: "listingId is required." }, { status: 400 });
  }

  const result = toggleWishlist(auth.ctx.user.id, listingId);
  return NextResponse.json(result);
}
