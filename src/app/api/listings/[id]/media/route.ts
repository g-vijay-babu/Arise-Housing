import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePublicUser, resolveAuthenticatedContext } from "@/lib/auth/guards";
import {
  createSignedMediaItem,
  deletePrivateMediaObject,
  MAX_MEDIA_PER_LISTING,
  sanitizeFileName,
  storePrivateMediaObject,
  validateUploadPayload,
} from "@/lib/storage/media-storage";
import {
  addListingMediaRecord,
  deleteListingMediaRecord,
  getListingForActor,
  getListingMediaCount,
  getMediaForListingActor,
  setCoverListingMedia,
} from "@/lib/store/platform-store";
import type { MediaType, PropertyMediaRecord } from "@/types/domain";

const MediaTypeSchema = z.enum(["IMAGE", "FLOOR_PLAN", "VIDEO", "DOCUMENT_PREVIEW"]).default("IMAGE");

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
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const records = getMediaForListingActor(id, actor);
  const media = await Promise.all(
    records.map((record) =>
      createSignedMediaItem({
        record,
        isPublicListing: listing.status === "PUBLISHED",
        actorUserId: actor?.userId ?? null,
      })
    )
  );
  return NextResponse.json({ media });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const actor = { userId: auth.ctx.user.id, roles: auth.ctx.user.roles };
  const listing = getListingForActor(id, actor);
  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  if (listing.ownerId !== auth.ctx.user.id && listing.creatorId !== auth.ctx.user.id) {
    return NextResponse.json({ error: "Only the property owner can upload media." }, { status: 403 });
  }

  const currentCount = getListingMediaCount(id);
  if (currentCount >= MAX_MEDIA_PER_LISTING) {
    return NextResponse.json(
      { error: `Maximum of ${MAX_MEDIA_PER_LISTING} media items per listing reached.` },
      { status: 400 }
    );
  }

  let fileName = "media.png";
  let mimeType = "";
  let bytes: Buffer;
  let mediaType: MediaType = "IMAGE";
  let caption = "";
  let isCover = currentCount === 0;

  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ error: "Invalid multipart form payload." }, { status: 400 });
    }
    const fileEntry = form.get("file");
    if (!fileEntry || typeof fileEntry === "string") {
      return NextResponse.json({ error: "File field is required." }, { status: 400 });
    }
    fileName = sanitizeFileName(fileEntry.name || "upload.png");
    mimeType = fileEntry.type || "";
    bytes = Buffer.from(await fileEntry.arrayBuffer());
    const parsedType = MediaTypeSchema.safeParse(form.get("mediaType") || "IMAGE");
    if (!parsedType.success) {
      return NextResponse.json({ error: "Invalid mediaType." }, { status: 400 });
    }
    mediaType = parsedType.data;
    caption = String(form.get("caption") || "").trim().slice(0, 140);
    if (form.get("isCover") === "true") isCover = true;
  } else {
    const json = await req.json().catch(() => null);
    const JsonUploadSchema = z.object({
      fileName: z.string().trim().min(1).max(120),
      mimeType: z.string().trim().min(3),
      base64Data: z.string().min(4),
      mediaType: MediaTypeSchema,
      caption: z.string().trim().max(140).optional().default(""),
      isCover: z.boolean().optional(),
    });
    const parsed = JsonUploadSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid media upload payload." },
        { status: 400 }
      );
    }
    fileName = sanitizeFileName(parsed.data.fileName);
    mimeType = parsed.data.mimeType;
    bytes = Buffer.from(parsed.data.base64Data, "base64");
    mediaType = parsed.data.mediaType;
    caption = parsed.data.caption;
    if (parsed.data.isCover !== undefined) isCover = parsed.data.isCover;
  }

  const validation = validateUploadPayload({
    mimeType,
    byteSize: bytes.length,
    bytes,
    mediaType,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const mediaId = `med_${crypto.randomUUID().slice(0, 12)}`;
  const storagePath = `${listing.countryCode}/${listing.id}/${mediaId}-${fileName}`;
  const stored = await storePrivateMediaObject({
    storagePath,
    mimeType,
    bytes,
  });
  if (!stored.ok) {
    return NextResponse.json({ error: stored.error }, { status: 500 });
  }

  const checksumSha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  const record: PropertyMediaRecord = {
    id: mediaId,
    listingId: listing.id,
    uploaderId: auth.ctx.user.id,
    storageBucket: stored.bucket,
    storagePath,
    mediaType,
    mimeType,
    byteSize: bytes.length,
    fileName,
    caption,
    sortOrder: currentCount,
    isCover,
    visibility: listing.status === "PUBLISHED" ? "PUBLIC_LISTING" : "PRIVATE_DRAFT",
    checksumSha256,
    createdAt: new Date().toISOString(),
  };

  const saved = addListingMediaRecord(record);
  const signed = await createSignedMediaItem({
    record: saved,
    isPublicListing: listing.status === "PUBLISHED",
    actorUserId: auth.ctx.user.id,
  });

  return NextResponse.json({ media: signed }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const mediaId = typeof body?.mediaId === "string" ? body.mediaId : "";
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId is required." }, { status: 400 });
  }
  const res = setCoverListingMedia({
    listingId: id,
    mediaId,
    actorUserId: auth.ctx.user.id,
  });
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }
  return NextResponse.json({ media: res.media });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  let mediaId = req.nextUrl.searchParams.get("mediaId") || "";
  if (!mediaId) {
    const body = await req.json().catch(() => null);
    if (typeof body?.mediaId === "string") mediaId = body.mediaId;
  }
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId is required." }, { status: 400 });
  }

  const listing = getListingForActor(id, { userId: auth.ctx.user.id, roles: auth.ctx.user.roles });
  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const deleted = deleteListingMediaRecord({
    listingId: id,
    mediaId,
    actorUserId: auth.ctx.user.id,
  });
  if (!deleted.ok) {
    return NextResponse.json({ error: deleted.error }, { status: deleted.status });
  }

  await deletePrivateMediaObject(deleted.storagePath);
  return NextResponse.json({ deleted: true });
}
