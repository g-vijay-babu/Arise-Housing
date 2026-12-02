import { NextResponse, type NextRequest } from "next/server";
import { listAllCountries } from "@/lib/store/platform-store";
import { getEnabledCountries, searchEnabledRegions } from "@/modules/countries/service";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q") || "";
  const country = req.nextUrl.searchParams.get("country") || "";
  const allCountries = listAllCountries();

  // If a disabled country is explicitly queried, return empty list (never expose disabled countries publicly)
  const countries =
    query || country
      ? searchEnabledRegions(allCountries, query, country)
      : getEnabledCountries(allCountries);

  return NextResponse.json({
    countries,
    totalCountries: countries.length,
    launchMode: "INDIA_ONLY",
  });
}
