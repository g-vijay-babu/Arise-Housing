import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import { createSignedMediaItem } from "@/lib/storage/media-storage";
import { getMediaForListingActor, getOwnerListings } from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) return auth.response;

  const actor = { userId: auth.ctx.user.id, roles: auth.ctx.user.roles };
  const listings = getOwnerListings(auth.ctx.user.id);

  const enriched = await Promise.all(
    listings.map(async (listing) => {
      const mediaRecords = getMediaForListingActor(listing.id, actor);
      const signedMedia = await Promise.all(
        mediaRecords.map((record) =>
          createSignedMediaItem({
            record,
            isPublicListing: listing.status === "PUBLISHED",
            actorUserId: actor.userId,
          })
        )
      );
      return {
        ...listing,
        mediaCount: signedMedia.length,
        media: signedMedia,
      };
    })
  );

  const summary = {
    total: enriched.length,
    drafts: enriched.filter((l) => l.status === "DRAFT").length,
    pendingVerification: enriched.filter((l) =>
      ["SUBMITTED", "AUTOMATED_CHECKS_PENDING", "VERIFICATION_PENDING", "ADMIN_APPROVAL_PENDING", "LEGAL_REVIEW_REQUIRED"].includes(
        l.status
      )
    ).length,
    actionRequired: enriched.filter((l) => l.status === "ADDITIONAL_DOCUMENTS_REQUIRED").length,
    published: enriched.filter((l) => l.status === "PUBLISHED").length,
  };

  return NextResponse.json({ listings: enriched, summary });
}
