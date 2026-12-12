import MarketplaceClient from "@/components/marketplace/MarketplaceClient";
import { loadPublicMarketplaceData } from "@/lib/marketplace/load-public-marketplace";

export const dynamic = "force-dynamic";

export default async function ResidentialPage() {
  const { enabledCountries, publishedListings, coverUrls } = await loadPublicMarketplaceData({
    category: "RESIDENTIAL",
  });

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
      initialCoverUrls={coverUrls}
      initialCategory="RESIDENTIAL"
      pageTitle="Residential Homes, Villas & Apartments."
      pageSubtitle="Explore BHK configurations, furnishing status, facing, and RERA-indexed residences across India."
      activePath="/residential"
    />
  );
}
