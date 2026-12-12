import OwnerDashboardClient from "@/components/portals/OwnerDashboardClient";
import { resolveServerActorFromCookies } from "@/lib/auth/guards";
import { createSignedMediaItem } from "@/lib/storage/media-storage";
import {
  findPublicUserById,
  getMediaForListingActor,
  getOwnerListings,
  listAllCountries,
} from "@/lib/store/platform-store";
import { getEnabledCountries } from "@/modules/countries/service";

export const dynamic = "force-dynamic";

export default async function OwnerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ create?: string }>;
}) {
  const sp = await searchParams;
  const enabledCountries = getEnabledCountries(listAllCountries());
  const ctx = await resolveServerActorFromCookies();
  const initialUser =
    ctx && ctx.session.portalScope === "PUBLIC" ? findPublicUserById(ctx.user.id) : null;

  const initialListings = initialUser
    ? await Promise.all(
        getOwnerListings(initialUser.id).map(async (listing) => {
          const mediaRecords = getMediaForListingActor(listing.id, {
            userId: initialUser.id,
            roles: initialUser.roles,
          });
          const media = await Promise.all(
            mediaRecords.map((record) =>
              createSignedMediaItem({
                record,
                isPublicListing: listing.status === "PUBLISHED",
                actorUserId: initialUser.id,
              })
            )
          );
          return {
            ...listing,
            mediaCount: media.length,
            media,
          };
        })
      )
    : [];

  return (
    <OwnerDashboardClient
      initialCountries={enabledCountries}
      initialUser={initialUser}
      initialListings={initialListings}
      initialCreateOpen={sp.create === "1"}
    />
  );
}
