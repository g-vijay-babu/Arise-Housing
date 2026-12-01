import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePublicUser } from "@/lib/auth/guards";
import { createVisit, getListingForActor, getUserVisits } from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to view visits." }, { status: 401 });
  }
  return NextResponse.json({ visits: getUserVisits(auth.ctx.user.id) });
}

const VisitSchema = z.object({
  listingId: z.string().min(1),
  date: z.string().min(4, "Please choose a visit date."),
  timeSlot: z.string().min(2, "Please choose a time slot."),
  visitType: z.enum(["IN_PERSON", "VIDEO_TOUR"]).default("IN_PERSON"),
  notes: z.string().trim().max(400).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to schedule a visit." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = VisitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid visit details." },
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

  const visit = createVisit(auth.ctx.user.id, {
    ...parsed.data,
    listingTitle: listing.title,
  });
  return NextResponse.json({ visit }, { status: 201 });
}
