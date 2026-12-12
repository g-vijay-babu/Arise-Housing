import MarketplaceClient from "@/components/marketplace/MarketplaceClient";
import { loadPublicMarketplaceData } from "@/lib/marketplace/load-public-marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { enabledCountries, publishedListings, coverUrls } = await loadPublicMarketplaceData();

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
      initialCoverUrls={coverUrls}
      activePath="/"
    />
  );
}
