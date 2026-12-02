import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePublicUser } from "@/lib/auth/guards";
import {
  createPrivateListingDraft,
  getPublicPublishedListings,
  listAllCountries,
} from "@/lib/store/platform-store";
import { resolveEnabledRegion } from "@/modules/countries/service";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const maxPriceRaw = sp.get("maxPrice");
  const listings = getPublicPublishedListings({
    cityId: sp.get("cityId") || "",
    countryCode: sp.get("countryCode") || "",
    listingType: sp.get("listingType") || "ALL",
    category: sp.get("category") || "ALL",
    maxPrice: maxPriceRaw ? Number(maxPriceRaw) : undefined,
    q: sp.get("q") || "",
  });
  return NextResponse.json({ listings, count: listings.length });
}

const CreateListingSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters."),
  neighborhood: z.string().trim().min(2, "Neighborhood / address is required."),
  category: z.enum(["RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "LAND"]).default("RESIDENTIAL"),
  propertyTypeCode: z.string().trim().default("APARTMENT_FLAT"),
  listingType: z.enum(["RENT", "SALE"]),
  price: z.coerce.number().positive("Price must be greater than zero."),
  bedrooms: z.coerce.number().int().min(0).max(20).nullable().default(2),
  bathrooms: z.coerce.number().min(0).max(20).nullable().default(2),
  areaSqft: z.coerce.number().int().min(100),
  furnished: z.string().trim().default("Semi-Furnished"),
  amenities: z.array(z.string()).default(["Ownership Evidence Pending"]),
  countryCode: z.string().min(2),
  cityId: z.string().min(2),
  submitForVerification: z.boolean().optional().default(false),
});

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
    propertyTypeCode: parsed.data.propertyTypeCode,
    listingType: parsed.data.listingType,
    title: parsed.data.title,
    price: parsed.data.price,
    bedrooms: parsed.data.bedrooms,
    bathrooms: parsed.data.bathrooms,
    areaSqft: parsed.data.areaSqft,
    furnished: parsed.data.furnished,
    amenities: parsed.data.amenities,
    submitForVerification: parsed.data.submitForVerification,
  });

  return NextResponse.json({ listing: created }, { status: 201 });
}
