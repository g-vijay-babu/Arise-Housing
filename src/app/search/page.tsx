import MarketplaceClient from "@/components/marketplace/MarketplaceClient";
import { loadPublicMarketplaceData } from "@/lib/marketplace/load-public-marketplace";
import type { PropertyCategory } from "@/types/domain";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ cityId?: string; listingType?: string; category?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const listingType = sp.listingType === "SALE" || sp.listingType === "RENT" ? sp.listingType : "ALL";
  const category: "ALL" | PropertyCategory =
    sp.category === "RESIDENTIAL" ||
    sp.category === "COMMERCIAL" ||
    sp.category === "INDUSTRIAL" ||
    sp.category === "LAND"
      ? sp.category
      : "ALL";
  const cityId = sp.cityId || "";
  const q = sp.q || "";

  const { enabledCountries, publishedListings, coverUrls } = await loadPublicMarketplaceData({
    cityId,
    listingType,
    category,
    q,
  });

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
      initialCoverUrls={coverUrls}
      initialCityId={cityId}
      initialListingType={listingType}
      initialCategory={category}
      initialQuery={q}
      pageTitle="Search Verified Properties Across India."
      pageSubtitle="Filter by city, purpose, budget, area, and category-specific engineering or legal attributes."
      activePath="/search"
    />
  );
}
