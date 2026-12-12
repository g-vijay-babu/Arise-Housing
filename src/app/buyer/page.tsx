import BuyerPortalClient from "@/components/portals/BuyerPortalClient";
import { getPublicPublishedListings } from "@/lib/store/platform-store";

export const dynamic = "force-dynamic";

export default function BuyerPortalPage() {
  const published = getPublicPublishedListings({ countryCode: "IN" });
  return <BuyerPortalClient publishedListings={published} />;
}
