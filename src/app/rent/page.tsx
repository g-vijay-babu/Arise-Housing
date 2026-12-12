import MarketplaceClient from "@/components/marketplace/MarketplaceClient";
import { loadPublicMarketplaceData } from "@/lib/marketplace/load-public-marketplace";

export const dynamic = "force-dynamic";

export default async function RentPage() {
  const { enabledCountries, publishedListings, coverUrls } = await loadPublicMarketplaceData({
    listingType: "RENT",
  });

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
      initialCoverUrls={coverUrls}
      initialListingType="RENT"
      pageTitle="Rent & Lease Verified Spaces."
      pageSubtitle="Move-in ready apartments, office suites, and logistics warehouses across major Indian cities."
      activePath="/rent"
    />
  );
}
