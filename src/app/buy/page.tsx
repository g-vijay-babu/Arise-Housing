import MarketplaceClient from "@/components/marketplace/MarketplaceClient";
import { loadPublicMarketplaceData } from "@/lib/marketplace/load-public-marketplace";

export const dynamic = "force-dynamic";

export default async function BuyPage() {
  const { enabledCountries, publishedListings, coverUrls } = await loadPublicMarketplaceData({
    listingType: "SALE",
  });

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
      initialCoverUrls={coverUrls}
      initialListingType="SALE"
      pageTitle="Buy Verified Properties in India."
      pageSubtitle="Freehold homes, Grade-A commercial floors, industrial units, and NA-converted land plots with 3-tier verification."
      activePath="/buy"
    />
  );
}
