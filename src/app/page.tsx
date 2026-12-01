import MarketplaceClient from "@/components/MarketplaceClient";
import { getPublicPublishedListings, listAllCountries } from "@/lib/store/platform-store";
import { getEnabledCountries } from "@/modules/countries/service";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const enabledCountries = getEnabledCountries(listAllCountries());
  const publishedListings = getPublicPublishedListings({
    countryCode: "IN",
    cityId: "in-bengaluru",
  });

  return (
    <MarketplaceClient
      initialCountries={enabledCountries}
      initialListings={publishedListings}
    />
  );
}
