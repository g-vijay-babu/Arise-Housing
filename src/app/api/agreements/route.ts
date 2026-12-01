import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePublicUser } from "@/lib/auth/guards";
import {
  createAgreementDraft,
  getListingForActor,
  getUserAgreements,
} from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to view agreements." }, { status: 401 });
  }
  return NextResponse.json({ agreements: getUserAgreements(auth.ctx.user.id) });
}

const AgreementSchema = z.object({
  listingId: z.string().min(1),
  moveInDate: z.string().min(4, "Please choose a move-in or closing date."),
  durationMonths: z.coerce.number().int().min(1).max(120).default(11),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to request an agreement." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = AgreementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid agreement details." },
      { status: 400 }
    );
  }

  const listing = getListingForActor(parsed.data.listingId, {
    userId: auth.ctx.user.id,
    roles: auth.ctx.user.roles,
  });
  if (!listing || listing.status !== "PUBLISHED") {
    return NextResponse.json({ error: "Published listing not found." }, { status: 404 });
  }

  const agreement = createAgreementDraft(auth.ctx.user.id, {
    ...parsed.data,
    listingTitle: listing.title,
    ownerName: listing.ownerName,
    agreementType: listing.listingType,
  });
  return NextResponse.json({ agreement }, { status: 201 });
}
