import { NextResponse, type NextRequest } from "next/server";
import { resolveAuthenticatedContext } from "@/lib/auth/guards";
import { getLocalPrivateMediaBytes, verifyMediaToken } from "@/lib/storage/media-storage";
import { getListingForActor, getMediaRecordById } from "@/lib/store/platform-store";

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
  const record = getMediaRecordById(id);
  if (!record) {
    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }

  const actor = await resolveAnyActor(req);
  const listing = getListingForActor(record.listingId, actor);
  if (!listing) {
    // Option C: Never leak existence of media on private draft/pending listings
    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }

  const sp = req.nextUrl.searchParams;
  const expUnix = Number(sp.get("exp") || "0");
  const scope = sp.get("scope") || "private";
  const sig = sp.get("sig") || "";

  const isPublishedPublic = listing.status === "PUBLISHED" && record.visibility === "PUBLIC_LISTING";
  if (!isPublishedPublic && !actor) {
    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }

  let scopeTag = `actor:${actor?.userId ?? "none"}`;
  if (scope === "public") {
    if (!isPublishedPublic) {
      return NextResponse.json({ error: "Forbidden media scope." }, { status: 403 });
    }
    scopeTag = "public";
  }

  const verified = verifyMediaToken({
    mediaId: record.id,
    listingId: record.listingId,
    expUnix,
    scopeTag,
    signature: sig,
  });
  if (!verified.ok) {
    return NextResponse.json({ error: verified.reason }, { status: 403 });
  }

  const bytes = getLocalPrivateMediaBytes(record.storagePath);
  if (!bytes) {
    return NextResponse.json({ error: "Media object unavailable." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": record.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
