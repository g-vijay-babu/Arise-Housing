import { createSignedMediaItem } from "@/lib/storage/media-storage";
import {
  getMediaForListingActor,
  getPublicPublishedListings,
  listAllCountries,
} from "@/lib/store/platform-store";
import { getEnabledCountries } from "@/modules/countries/service";
import type { PropertyCategory } from "@/types/domain";

export async function loadPublicMarketplaceData(filters?: {
  cityId?: string;
  listingType?: "ALL" | "RENT" | "SALE";
  category?: "ALL" | PropertyCategory;
  q?: string;
}) {
  const enabledCountries = getEnabledCountries(listAllCountries());
  const publishedListings = getPublicPublishedListings({
    countryCode: "IN",
    cityId: filters?.cityId || "",
    listingType: filters?.listingType || "ALL",
    category: filters?.category || "ALL",
    q: filters?.q || "",
  });

  const coverUrlEntries = await Promise.all(
    publishedListings.map(async (listing) => {
      const media = getMediaForListingActor(listing.id, null);
      const cover = media.find((m) => m.isCover) ?? media[0];
      if (!cover) return [listing.id, null] as const;
      const signed = await createSignedMediaItem({
        record: cover,
        isPublicListing: true,
        actorUserId: null,
      });
      return [listing.id, signed.signedUrl] as const;
    })
  );

  return {
    enabledCountries,
    publishedListings,
    coverUrls: Object.fromEntries(coverUrlEntries) as Record<string, string | null>,
  };
}
