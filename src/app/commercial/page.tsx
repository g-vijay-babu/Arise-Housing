import MarketplaceClient from "@/components/marketplace/MarketplaceClient";
import { loadPublicMarketplaceData } from "@/lib/marketplace/load-public-marketplace";

export const dynamic = "force-dynamic";

export default async function CommercialPage() {
  const { enabledCountries, publishedListings, coverUrls } = await loadPublicMarketplaceData({
    category: "COMMERCIAL",
  });

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
      initialCoverUrls={coverUrls}
      initialCategory="COMMERCIAL"
      pageTitle="Commercial Offices, Retail & Showrooms."
      pageSubtitle="Filter by workstations, cabins, Fire NOC, Occupancy Certificate, and power backup capacity."
      activePath="/commercial"
    />
  );
}
