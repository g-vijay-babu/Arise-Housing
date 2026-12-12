import { notFound } from "next/navigation";
import ListingDetailClient from "@/components/marketplace/ListingDetailClient";
import { resolveServerActorFromCookies } from "@/lib/auth/guards";
import { createSignedMediaItem } from "@/lib/storage/media-storage";
import {
  findPublicUserById,
  getListingForActor,
  getMediaForListingActor,
} from "@/lib/store/platform-store";

export const dynamic = "force-dynamic";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await resolveServerActorFromCookies();
  const actor = ctx ? { userId: ctx.user.id, roles: ctx.user.roles } : null;

  const listing = getListingForActor(id, actor);
  if (!listing) {
    notFound();
  }

  const rawMedia = getMediaForListingActor(id, actor);
  const signedMedia = await Promise.all(
    rawMedia.map((record) =>
      createSignedMediaItem({
        record,
        isPublicListing: listing.status === "PUBLISHED",
        actorUserId: actor?.userId ?? null,
      })
    )
  );

  const initialUser = ctx && ctx.session.portalScope === "PUBLIC" ? findPublicUserById(ctx.user.id) : null;

  return (
    <ListingDetailClient
      initialListing={listing}
      initialMedia={signedMedia}
      initialUser={initialUser}
    />
  );
}
