import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import { unlockListingContact } from "@/lib/store/platform-store";

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to contact the owner." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const listingId = String(body?.listingId || "");
  if (!listingId) {
    return NextResponse.json({ error: "listingId is required." }, { status: 400 });
  }

  const outcome = unlockListingContact(auth.ctx.user.id, listingId);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error, code: outcome.code },
      { status: outcome.status }
    );
  }
  return NextResponse.json(outcome);
}
