import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import {
  createPrivateListingDraft,
  getPublicPublishedListings,
  listAllCountries,
} from "@/lib/store/platform-store";
import { resolveEnabledRegion } from "@/modules/countries/service";
import { CreateListingSchema, normalizeCategoryInput } from "@/modules/listings/validation";

function parseOptionalNum(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const sortRaw = sp.get("sort");
  const sort =
    sortRaw === "price_asc" || sortRaw === "price_desc" || sortRaw === "area_desc" || sortRaw === "newest"
      ? sortRaw
      : "newest";

  const listings = getPublicPublishedListings({
    cityId: sp.get("cityId") || "",
    countryCode: sp.get("countryCode") || "",
    listingType: sp.get("listingType") || "ALL",
    category: sp.get("category") || "ALL",
    propertyTypeCode: sp.get("propertyTypeCode") || "ALL",
    minPrice: parseOptionalNum(sp.get("minPrice")),
    maxPrice: parseOptionalNum(sp.get("maxPrice")),
    minArea: parseOptionalNum(sp.get("minArea")),
    maxArea: parseOptionalNum(sp.get("maxArea")),
    bedrooms: parseOptionalNum(sp.get("bedrooms")),
    furnished: sp.get("furnished") || "ALL",
    fireNoc: sp.get("fireNoc") === "true",
    minWorkstations: parseOptionalNum(sp.get("minWorkstations")),
    minClearHeightFt: parseOptionalNum(sp.get("minClearHeightFt")),
    minPowerLoadKw: parseOptionalNum(sp.get("minPowerLoadKw")),
    craneProvision: sp.get("craneProvision") === "true",
    landUseZone: sp.get("landUseZone") || "ALL",
    conversionStatus: sp.get("conversionStatus") || "ALL",
    cornerPlot: sp.get("cornerPlot") === "true",
    sort,
    q: sp.get("q") || "",
  });
  return NextResponse.json({ listings, count: listings.length });
}

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in first to post a property." }, { status: 401 });
  }

  const { user } = auth.ctx;
  if (user.activeUserType !== "OWNER" && !user.roles.includes("OWNER")) {
    return NextResponse.json(
      { error: "Switch role to Property Owner to create a property listing." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateListingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid listing." },
      { status: 400 }
    );
  }

  const resolved = resolveEnabledRegion(
    listAllCountries(),
    parsed.data.countryCode,
    parsed.data.cityId
  );
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error, code: resolved.code },
      { status: resolved.code === "COUNTRY_DISABLED" ? 403 : 400 }
    );
  }

  const normalized = normalizeCategoryInput({
    category: parsed.data.category,
    propertyTypeCode: parsed.data.propertyTypeCode,
    bedrooms: parsed.data.bedrooms,
    bathrooms: parsed.data.bathrooms,
    furnished: parsed.data.furnished,
  });

  // Option C: Always created as private DRAFT or VERIFICATION_PENDING — never PUBLISHED
  const created = createPrivateListingDraft({
    creatorId: user.id,
    ownerName: user.fullName,
    countryCode: resolved.region.countryCode,
    cityId: resolved.region.cityId,
    cityName: resolved.region.cityName,
    currencyCode: resolved.region.currencyCode,
    currencySymbol: resolved.region.currencySymbol,
    neighborhood: parsed.data.neighborhood,
    category: parsed.data.category,
    propertyTypeCode: normalized.propertyTypeCode,
    listingType: parsed.data.listingType,
    title: parsed.data.title,
    description: parsed.data.description,
    highlights: parsed.data.highlights,
    price: parsed.data.price,
    bedrooms: normalized.bedrooms,
    bathrooms: normalized.bathrooms,
    areaSqft: parsed.data.areaSqft,
    furnished: normalized.furnished,
    amenities: parsed.data.amenities,
    submitForVerification: parsed.data.submitForVerification,
    residentialDetails: parsed.data.residentialDetails ?? null,
    commercialDetails: parsed.data.commercialDetails ?? null,
    industrialDetails: parsed.data.industrialDetails ?? null,
    landDetails: parsed.data.landDetails ?? null,
  });

  return NextResponse.json({ listing: created }, { status: 201 });
}
