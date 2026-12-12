import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser, resolveAuthenticatedContext } from "@/lib/auth/guards";
import { createSignedMediaItem, deletePrivateMediaObject } from "@/lib/storage/media-storage";
import {
  deleteOwnerDraftListing,
  getListingForActor,
  getMediaForListingActor,
  listAllCountries,
  updateOwnerListingDraft,
} from "@/lib/store/platform-store";
import { resolveEnabledRegion } from "@/modules/countries/service";
import { isValidPropertyTypeForCategory } from "@/modules/listings/categories";
import { UpdateOwnerListingSchema } from "@/modules/listings/validation";

async function resolveAnyActor(req: NextRequest) {
  const publicCtx = await resolveAuthenticatedContext(req, "PUBLIC");
  const adminCtx = !publicCtx ? await resolveAuthenticatedContext(req, "ADMIN") : null;
  const superCtx = !publicCtx && !adminCtx ? await resolveAuthenticatedContext(req, "SUPER_ADMIN") : null;
  const activeCtx = publicCtx ?? adminCtx ?? superCtx;
  return activeCtx ? { userId: activeCtx.user.id, roles: activeCtx.user.roles } : null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actor = await resolveAnyActor(req);

  const listing = getListingForActor(id, actor);
  if (!listing) {
    // Return uniform 404 so guessing a private draft/pending ID leaks zero information
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const rawMedia = getMediaForListingActor(id, actor);
  const isPublicListing = listing.status === "PUBLISHED";
  const media = await Promise.all(
    rawMedia.map((record) =>
      createSignedMediaItem({
        record,
        isPublicListing,
        actorUserId: actor?.userId ?? null,
      })
    )
  );

  return NextResponse.json({ listing, media });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = getListingForActor(id, { userId: auth.ctx.user.id, roles: auth.ctx.user.roles });
  if (!existing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateOwnerListingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid listing update payload." },
      { status: 400 }
    );
  }

  let resolvedCityName: string | undefined;
  if (parsed.data.cityId) {
    const resolved = resolveEnabledRegion(listAllCountries(), existing.countryCode, parsed.data.cityId);
    if (!resolved.ok) {
      return NextResponse.json(
        { error: resolved.error, code: resolved.code },
        { status: resolved.code === "COUNTRY_DISABLED" ? 403 : 400 }
      );
    }
    resolvedCityName = resolved.region.cityName;
  }

  if (
    parsed.data.propertyTypeCode &&
    !isValidPropertyTypeForCategory(existing.category, parsed.data.propertyTypeCode)
  ) {
    return NextResponse.json(
      { error: `Property type ${parsed.data.propertyTypeCode} is invalid for ${existing.category}.` },
      { status: 400 }
    );
  }

  const result = updateOwnerListingDraft({
    actorUserId: auth.ctx.user.id,
    listingId: id,
    patch: {
      ...parsed.data,
      cityName: resolvedCityName,
    },
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ listing: result.listing });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = deleteOwnerDraftListing({
    actorUserId: auth.ctx.user.id,
    listingId: id,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  await Promise.all(result.removedMediaPaths.map((path) => deletePrivateMediaObject(path)));
  return NextResponse.json({ deleted: true });
}
