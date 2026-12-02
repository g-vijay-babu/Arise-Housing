import { NextResponse, type NextRequest } from "next/server";
import { listAllCountries } from "@/lib/store/platform-store";
import { findNearestEnabledRegion } from "@/modules/countries/service";

export async function GET(req: NextRequest) {
  const latRaw = req.nextUrl.searchParams.get("lat");
  const lngRaw = req.nextUrl.searchParams.get("lng");
  const lat = Number(latRaw);
  const lng = Number(lngRaw);

  if (
    latRaw === null ||
    lngRaw === null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json({ error: "Valid lat and lng coordinates are required." }, { status: 400 });
  }

  const region = findNearestEnabledRegion(listAllCountries(), lat, lng);
  if (!region) {
    return NextResponse.json({ error: "No enabled regions found." }, { status: 404 });
  }
  return NextResponse.json({ region });
}
