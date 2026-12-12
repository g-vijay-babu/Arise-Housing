import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createSupabaseServiceClient, isSupabaseAdminConfigured } from "@/lib/supabase/server";
import type { MediaType, PropertyMediaRecord, SignedPropertyMediaItem } from "@/types/domain";

export const PRIVATE_MEDIA_BUCKET = "property-media-private";
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MEDIA_PER_LISTING = 12;
export const SIGNED_URL_TTL_SECONDS = 15 * 60; // 15 minutes

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const globalMediaStore = globalThis as unknown as {
  __arisePrivateMediaBytes?: Map<string, Buffer>;
  __ariseDisableDiskMedia?: boolean;
};

function getPrivateMediaDir(): string {
  return process.env.ARISE_MEDIA_DIR || path.join(process.cwd(), "data", "private-media");
}

function isMediaDiskPersistenceEnabled(): boolean {
  if (process.env.ARISE_DISABLE_DISK_PERSISTENCE === "true") return false;
  if (process.env.ARISE_MEDIA_DIR) return true;
  if (globalMediaStore.__ariseDisableDiskMedia) return false;
  if (process.argv.some((arg) => arg.includes("--test") || arg.endsWith(".test.ts"))) {
    return false;
  }
  return true;
}

function resolveMediaDiskPath(storagePath: string): string | null {
  const baseDir = path.resolve(getPrivateMediaDir());
  const normalizedRel = storagePath.replace(/^[/\\]+/, "").replace(/\.\./g, "_");
  const target = path.resolve(baseDir, normalizedRel);
  if (!target.startsWith(baseDir + path.sep) && target !== baseDir) {
    return null;
  }
  return target;
}

function getMemoryByteStore(): Map<string, Buffer> {
  if (!globalMediaStore.__arisePrivateMediaBytes) {
    globalMediaStore.__arisePrivateMediaBytes = new Map();
  }
  return globalMediaStore.__arisePrivateMediaBytes;
}

export function resetPrivateMediaBytesForTest(): void {
  if (!process.env.ARISE_MEDIA_DIR) {
    globalMediaStore.__ariseDisableDiskMedia = true;
  }
  globalMediaStore.__arisePrivateMediaBytes = new Map();
}

function getMediaSigningSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32 && !configured.startsWith("replace-with-")) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be at least 32 characters in production.");
  }
  return "arise-global-properties-dev-media-signing-secret-2026";
}

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() || "upload";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  return cleaned || "upload";
}

export function validateMagicBytes(mimeType: string, buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (mimeType === "image/png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "application/pdf") {
    return buf.subarray(0, 4).toString("ascii") === "%PDF";
  }
  return false;
}

export function validateUploadPayload(params: {
  mimeType: string;
  byteSize: number;
  bytes: Buffer;
  mediaType: MediaType;
}): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(params.mimeType)) {
    return {
      ok: false,
      error: "Unsupported file format. Only JPEG, PNG, WEBP images and PDF floor plans are allowed.",
    };
  }
  if (params.mimeType === "application/pdf" && params.mediaType === "IMAGE") {
    return {
      ok: false,
      error: "PDF files must use mediaType FLOOR_PLAN or DOCUMENT_PREVIEW.",
    };
  }
  if (params.byteSize <= 0 || params.byteSize > MAX_MEDIA_BYTES) {
    return {
      ok: false,
      error: "File size must be between 1 byte and 5 MB.",
    };
  }
  if (!validateMagicBytes(params.mimeType, params.bytes)) {
    return {
      ok: false,
      error: "File signature does not match the declared MIME type.",
    };
  }
  return { ok: true };
}

export async function storePrivateMediaObject(params: {
  storagePath: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<{ ok: true; bucket: string } | { ok: false; error: string }> {
  const supabase = createSupabaseServiceClient();
  if (supabase && isSupabaseAdminConfigured()) {
    const { error } = await supabase.storage
      .from(PRIVATE_MEDIA_BUCKET)
      .upload(params.storagePath, params.bytes, {
        contentType: params.mimeType,
        upsert: false,
      });
    if (error) {
      return { ok: false, error: `Private storage upload failed: ${error.message}` };
    }
    return { ok: true, bucket: PRIVATE_MEDIA_BUCKET };
  }

  getMemoryByteStore().set(params.storagePath, Buffer.from(params.bytes));
  if (isMediaDiskPersistenceEnabled()) {
    const diskPath = resolveMediaDiskPath(params.storagePath);
    if (diskPath) {
      fs.mkdirSync(path.dirname(diskPath), { recursive: true });
      fs.writeFileSync(diskPath, params.bytes);
    }
  }
  return { ok: true, bucket: PRIVATE_MEDIA_BUCKET };
}

export async function deletePrivateMediaObject(storagePath: string): Promise<void> {
  const supabase = createSupabaseServiceClient();
  if (supabase && isSupabaseAdminConfigured()) {
    await supabase.storage.from(PRIVATE_MEDIA_BUCKET).remove([storagePath]).catch(() => null);
  }
  getMemoryByteStore().delete(storagePath);
  if (isMediaDiskPersistenceEnabled()) {
    const diskPath = resolveMediaDiskPath(storagePath);
    if (diskPath && fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }
  }
}

export function getLocalPrivateMediaBytes(storagePath: string): Buffer | null {
  const cached = getMemoryByteStore().get(storagePath);
  if (cached) return cached;
  if (isMediaDiskPersistenceEnabled()) {
    const diskPath = resolveMediaDiskPath(storagePath);
    if (diskPath && fs.existsSync(diskPath)) {
      const loaded = fs.readFileSync(diskPath);
      getMemoryByteStore().set(storagePath, loaded);
      return loaded;
    }
  }
  return null;
}

function buildSignaturePayload(params: {
  mediaId: string;
  listingId: string;
  expUnix: number;
  scopeTag: string;
}): string {
  return `media:${params.mediaId}:${params.listingId}:${params.expUnix}:${params.scopeTag}`;
}

export function signMediaToken(params: {
  mediaId: string;
  listingId: string;
  expUnix: number;
  scopeTag: string;
}): string {
  const payload = buildSignaturePayload(params);
  return crypto
    .createHmac("sha256", getMediaSigningSecret())
    .update(payload)
    .digest("base64url");
}

export function verifyMediaToken(params: {
  mediaId: string;
  listingId: string;
  expUnix: number;
  scopeTag: string;
  signature: string;
}): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(params.expUnix) || params.expUnix <= Math.floor(Date.now() / 1000)) {
    return { ok: false, reason: "Signed media URL has expired." };
  }
  const expected = signMediaToken({
    mediaId: params.mediaId,
    listingId: params.listingId,
    expUnix: params.expUnix,
    scopeTag: params.scopeTag,
  });
  const a = Buffer.from(expected);
  const b = Buffer.from(params.signature || "");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "Invalid media signature." };
  }
  return { ok: true };
}

export async function createSignedMediaItem(params: {
  record: PropertyMediaRecord;
  isPublicListing: boolean;
  actorUserId: string | null;
  ttlSeconds?: number;
}): Promise<SignedPropertyMediaItem> {
  const ttl = params.ttlSeconds ?? SIGNED_URL_TTL_SECONDS;
  const expUnix = Math.floor(Date.now() / 1000) + ttl;
  const expiresAtIso = new Date(expUnix * 1000).toISOString();

  const supabase = createSupabaseServiceClient();
  if (supabase && isSupabaseAdminConfigured() && !getMemoryByteStore().has(params.record.storagePath)) {
    const { data } = await supabase.storage
      .from(PRIVATE_MEDIA_BUCKET)
      .createSignedUrl(params.record.storagePath, ttl);
    if (data?.signedUrl) {
      return {
        ...params.record,
        signedUrl: data.signedUrl,
        signedUrlExpiresAt: expiresAtIso,
      };
    }
  }

  const scopeTag = params.isPublicListing ? "public" : `actor:${params.actorUserId ?? "none"}`;
  const sig = signMediaToken({
    mediaId: params.record.id,
    listingId: params.record.listingId,
    expUnix,
    scopeTag,
  });

  const scopeParam = params.isPublicListing ? "public" : "private";
  return {
    ...params.record,
    signedUrl: `/api/media/${params.record.id}/signed?exp=${expUnix}&scope=${scopeParam}&sig=${encodeURIComponent(sig)}`,
    signedUrlExpiresAt: expiresAtIso,
  };
}
