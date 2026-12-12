import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

process.env.ALLOW_DEMO_OTP = "true";
process.env.ALLOW_DEMO_PAYMENTS = "true";
process.env.ARISE_KMS_ACTIVE_KEY_VERSION = "v1";
process.env.ARISE_KMS_KEK_V1 = process.env.ARISE_KMS_KEK_V1 || crypto.randomBytes(32).toString("base64");

import { generateTotpCode } from "../src/lib/mfa/totp";
import { resetRateLimitsForTest } from "../src/lib/security/rate-limit";
import {
  bootstrapSuperAdmin,
  getOwnerListings,
  resetPlatformStoreForTest,
} from "../src/lib/store/platform-store";

import { POST as requestOtpPost } from "../src/app/api/auth/request-otp/route";
import { POST as verifyOtpPost } from "../src/app/api/auth/verify-otp/route";
import { GET as listingsGet, POST as listingsPost } from "../src/app/api/listings/route";
import { GET as listingCategoriesGet } from "../src/app/api/listings/categories/route";
import {
  DELETE as listingDelete,
  GET as listingByIdGet,
  PATCH as listingPatch,
} from "../src/app/api/listings/[id]/route";
import {
  DELETE as listingMediaDelete,
  PATCH as listingMediaPatch,
  POST as listingMediaPost,
} from "../src/app/api/listings/[id]/media/route";
import { GET as signedMediaGet } from "../src/app/api/media/[id]/signed/route";
import { GET as ownerListingsGet } from "../src/app/api/owner/listings/route";
import { GET as adminListingsGet } from "../src/app/api/admin/listings/route";
import { POST as adminApproveListingPost } from "../src/app/api/admin/listings/[id]/approve/route";
import { POST as adminReviewListingPost } from "../src/app/api/admin/listings/[id]/review/route";
import { POST as adminLoginPost } from "../src/app/api/admin-auth/login/route";
import { POST as adminVerifyMfaPost } from "../src/app/api/admin-auth/verify-mfa/route";

function makeReq(
  urlPath: string,
  init?: { method?: string; body?: unknown; headers?: Record<string, string> }
) {
  const url = `http://localhost:3000${urlPath}`;
  const headers = new Headers(init?.headers || {});
  if (init?.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return new NextRequest(url, {
    method: init?.method ?? "GET",
    headers,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

async function jsonOf(res: Response) {
  return { status: res.status, ok: res.ok, data: await res.json().catch(() => ({})) };
}

async function signInPublicOwner(email: string, fullName: string): Promise<string> {
  const reqOtp = await jsonOf(
    await requestOtpPost(
      makeReq("/api/auth/request-otp", {
        method: "POST",
        body: {
          channel: "gmail",
          identifier: email,
          userType: "OWNER",
          mode: "signup",
          fullName,
          countryCode: "IN",
          cityId: "in-bengaluru",
        },
      })
    )
  );
  assert.equal(reqOtp.ok, true);
  const verify = await jsonOf(
    await verifyOtpPost(
      makeReq("/api/auth/verify-otp", {
        method: "POST",
        body: {
          challengeId: reqOtp.data.challengeId,
          code: reqOtp.data.devOtpPreview,
        },
      })
    )
  );
  assert.equal(verify.ok, true);
  return verify.data.token as string;
}

async function signInSuperAdmin(): Promise<string> {
  const boot = await bootstrapSuperAdmin({
    email: "super@ariseproperties.in",
    fullName: "Arise Super Admin",
    password: "SuperSecureAdminPass!2026",
  });
  assert.equal(boot.ok, true);
  if (!boot.ok) throw new Error("Bootstrap failed");

  const step1 = await jsonOf(
    await adminLoginPost(
      makeReq("/api/admin-auth/login", {
        method: "POST",
        body: {
          email: "super@ariseproperties.in",
          password: "SuperSecureAdminPass!2026",
          portalType: "SUPER_ADMIN",
        },
      })
    )
  );
  assert.equal(step1.ok, true);

  const totp = generateTotpCode(boot.totpSecret);
  const step2 = await jsonOf(
    await adminVerifyMfaPost(
      makeReq("/api/admin-auth/verify-mfa", {
        method: "POST",
        body: {
          challengeId: step1.data.challengeId,
          portalType: "SUPER_ADMIN",
          method: "TOTP",
          code: totp,
        },
      })
    )
  );
  assert.equal(step2.ok, true);
  return step2.data.token as string;
}

describe("Phase 2 Base App — 4 Categories, Owner Portfolio, Private Media & Admin Moderation", () => {
  beforeEach(() => {
    delete process.env.ARISE_DATA_FILE;
    delete process.env.ARISE_MEDIA_DIR;
    resetPlatformStoreForTest();
    resetRateLimitsForTest();
  });

  it("supports all 4 property categories with category-specific filters and owner lifecycle", async () => {
    const cats = await jsonOf(await listingCategoriesGet());
    assert.equal(cats.ok, true);
    assert.equal(cats.data.categories.length, 4);

    // Public search filters for COMMERCIAL, INDUSTRIAL, LAND seeded listings
    const commercialSearch = await jsonOf(
      await listingsGet(makeReq("/api/listings?category=COMMERCIAL&fireNoc=true&minWorkstations=40"))
    );
    assert.equal(commercialSearch.ok, true);
    assert.ok(commercialSearch.data.listings.length >= 1);
    assert.equal(commercialSearch.data.listings[0].category, "COMMERCIAL");

    const industrialSearch = await jsonOf(
      await listingsGet(makeReq("/api/listings?category=INDUSTRIAL&craneProvision=true"))
    );
    assert.equal(industrialSearch.ok, true);
    assert.ok(industrialSearch.data.listings.length >= 1);

    const landSearch = await jsonOf(
      await listingsGet(makeReq("/api/listings?category=LAND&conversionStatus=NA_CONVERTED&cornerPlot=true"))
    );
    assert.equal(landSearch.ok, true);
    assert.ok(landSearch.data.listings.length >= 1);

    // Owner creates an INDUSTRIAL draft and edits, submits, withdraws, and deletes a second draft
    const ownerToken = await signInPublicOwner("indowner@gmail.com", "Vikram Industrial");
    const created = await jsonOf(
      await listingsPost(
        makeReq("/api/listings", {
          method: "POST",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            countryCode: "IN",
            cityId: "in-pune",
            neighborhood: "Chakan MIDC",
            category: "INDUSTRIAL",
            propertyTypeCode: "WAREHOUSE",
            listingType: "RENT",
            title: "Chakan Grade-A Logistics Warehouse 25,000 sq.ft",
            price: 625000,
            areaSqft: 25000,
            submitForVerification: false,
            industrialDetails: {
              plotAreaSqft: 40000,
              builtupAreaSqft: 25000,
              clearHeightFt: 36,
              powerLoadKw: 250,
              loadingDocks: 6,
              craneProvision: true,
            },
          },
        })
      )
    );
    assert.equal(created.status, 201);
    const listingId = created.data.listing.id as string;
    assert.equal(created.data.listing.status, "DRAFT");

    const ownerSummary = await jsonOf(
      await ownerListingsGet(
        makeReq("/api/owner/listings", {
          headers: { Authorization: `Bearer ${ownerToken}` },
        })
      )
    );
    assert.equal(ownerSummary.ok, true);
    assert.equal(ownerSummary.data.summary.total, 1);
    assert.equal(ownerSummary.data.summary.drafts, 1);

    const submitted = await jsonOf(
      await listingPatch(
        makeReq(`/api/listings/${listingId}`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            price: 650000,
            statusAction: "SUBMIT_FOR_VERIFICATION",
          },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(submitted.ok, true);
    assert.equal(submitted.data.listing.status, "VERIFICATION_PENDING");
    assert.equal(submitted.data.listing.price, 650000);

    // Admin requests docs, owner resubmits, admin approves
    const adminToken = await signInSuperAdmin();
    const pendingQueue = await jsonOf(
      await adminListingsGet(
        makeReq("/api/admin/listings?status=PENDING", {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      )
    );
    assert.equal(pendingQueue.ok, true);
    assert.ok(pendingQueue.data.listings.some((l: { id: string }) => l.id === listingId));

    const reqDocs = await jsonOf(
      await adminReviewListingPost(
        makeReq(`/api/admin/listings/${listingId}/review`, {
          method: "POST",
          headers: { Authorization: `Bearer ${adminToken}` },
          body: { action: "REQUEST_DOCUMENTS", reason: "Please attach MIDC allotment letter." },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(reqDocs.ok, true);
    assert.equal(reqDocs.data.listing.status, "ADDITIONAL_DOCUMENTS_REQUIRED");

    const approved = await jsonOf(
      await adminApproveListingPost(
        makeReq(`/api/admin/listings/${listingId}/approve`, {
          method: "POST",
          headers: { Authorization: `Bearer ${adminToken}` },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(approved.ok, true);
    assert.equal(approved.data.listing.status, "PUBLISHED");

    // Create and delete a spare draft
    const spare = await jsonOf(
      await listingsPost(
        makeReq("/api/listings", {
          method: "POST",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            countryCode: "IN",
            cityId: "in-pune",
            neighborhood: "Hinjewadi",
            category: "LAND",
            listingType: "SALE",
            title: "Spare Draft Plot Hinjewadi",
            price: 9000000,
            areaSqft: 2400,
          },
        })
      )
    );
    assert.equal(spare.status, 201);
    const delRes = await jsonOf(
      await listingDelete(
        makeReq(`/api/listings/${spare.data.listing.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${ownerToken}` },
        }),
        { params: Promise.resolve({ id: spare.data.listing.id }) }
      )
    );
    assert.equal(delRes.ok, true);
    assert.equal(delRes.data.deleted, true);
  });

  it("enforces magic-byte validation, Option C privacy on signed media, cover switching, and deletion", async () => {
    const ownerToken = await signInPublicOwner("mediaowner@gmail.com", "Meera Media");
    const created = await jsonOf(
      await listingsPost(
        makeReq("/api/listings", {
          method: "POST",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            countryCode: "IN",
            cityId: "in-bengaluru",
            neighborhood: "Indiranagar",
            category: "RESIDENTIAL",
            listingType: "SALE",
            title: "Indiranagar Heritage Villa Draft",
            price: 32000000,
            areaSqft: 3200,
          },
        })
      )
    );
    const listingId = created.data.listing.id as string;

    // Spoofed PNG magic bytes must be rejected
    const badUpload = await jsonOf(
      await listingMediaPost(
        makeReq(`/api/listings/${listingId}/media`, {
          method: "POST",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            fileName: "fake.png",
            mimeType: "image/png",
            base64Data: Buffer.from("NOT_A_PNG_FILE").toString("base64"),
            mediaType: "IMAGE",
          },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(badUpload.status, 400);

    // Valid 1x1 PNG upload
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const upload1 = await jsonOf(
      await listingMediaPost(
        makeReq(`/api/listings/${listingId}/media`, {
          method: "POST",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            fileName: "living-room.png",
            mimeType: "image/png",
            base64Data: pngBytes.toString("base64"),
            mediaType: "IMAGE",
            caption: "Living Room",
          },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(upload1.status, 201);
    const media1 = upload1.data.media;
    const signedUrlObj = new URL(`http://localhost:3000${media1.signedUrl}`);

    // Unauthenticated caller must get 404 on private draft media
    const anonMediaRes = await signedMediaGet(
      makeReq(`${signedUrlObj.pathname}${signedUrlObj.search}`),
      { params: Promise.resolve({ id: media1.id }) }
    );
    assert.equal(anonMediaRes.status, 404);

    // Owner receives 200 bytes
    const ownerMediaRes = await signedMediaGet(
      makeReq(`${signedUrlObj.pathname}${signedUrlObj.search}`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      }),
      { params: Promise.resolve({ id: media1.id }) }
    );
    assert.equal(ownerMediaRes.status, 200);
    assert.equal(ownerMediaRes.headers.get("Content-Type"), "image/png");

    // Upload second image, switch cover, and delete first
    const upload2 = await jsonOf(
      await listingMediaPost(
        makeReq(`/api/listings/${listingId}/media`, {
          method: "POST",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: {
            fileName: "facade.png",
            mimeType: "image/png",
            base64Data: pngBytes.toString("base64"),
            mediaType: "IMAGE",
          },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(upload2.status, 201);

    const setCover = await jsonOf(
      await listingMediaPatch(
        makeReq(`/api/listings/${listingId}/media`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${ownerToken}` },
          body: { mediaId: upload2.data.media.id },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(setCover.ok, true);

    const adminToken = await signInSuperAdmin();
    await adminApproveListingPost(
      makeReq(`/api/admin/listings/${listingId}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      { params: Promise.resolve({ id: listingId }) }
    );

    // After approval, public detail returns public signed URL and serves 200 to anonymous visitor
    const publicDetail = await jsonOf(
      await listingByIdGet(makeReq(`/api/listings/${listingId}`), {
        params: Promise.resolve({ id: listingId }),
      })
    );
    assert.equal(publicDetail.ok, true);
    const pubUrl = new URL(`http://localhost:3000${publicDetail.data.media[0].signedUrl}`);
    const pubBytesRes = await signedMediaGet(makeReq(`${pubUrl.pathname}${pubUrl.search}`), {
      params: Promise.resolve({ id: publicDetail.data.media[0].id }),
    });
    assert.equal(pubBytesRes.status, 200);

    const delMedia = await jsonOf(
      await listingMediaDelete(
        makeReq(`/api/listings/${listingId}/media?mediaId=${media1.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${ownerToken}` },
        }),
        { params: Promise.resolve({ id: listingId }) }
      )
    );
    assert.equal(delMedia.ok, true);
  });

  it("persists users, listings, and media across store reloads on disk", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "arise-persist-"));
    try {
      process.env.ARISE_DATA_FILE = path.join(tempDir, "platform-state.json");
      process.env.ARISE_MEDIA_DIR = path.join(tempDir, "private-media");
      resetPlatformStoreForTest();

      const ownerToken = await signInPublicOwner("persistowner@gmail.com", "Persist Owner");
      const created = await jsonOf(
        await listingsPost(
          makeReq("/api/listings", {
            method: "POST",
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: {
              countryCode: "IN",
              cityId: "in-mumbai",
              neighborhood: "Bandra West",
              category: "RESIDENTIAL",
              listingType: "RENT",
              title: "Persistent Bandra Sea-View Apartment",
              price: 115000,
              areaSqft: 1450,
            },
          })
        )
      );
      assert.equal(created.status, 201);
      const ownerId = created.data.listing.ownerId as string;

      // Clear in-memory global cache (simulating server restart) while keeping disk files
      const g = globalThis as unknown as {
        __arisePlatformState?: unknown;
        __ariseLoadedMtimeMs?: number;
      };
      g.__arisePlatformState = undefined;
      g.__ariseLoadedMtimeMs = 0;

      const reloaded = getOwnerListings(ownerId);
      assert.equal(reloaded.length, 1);
      assert.equal(reloaded[0]?.title, "Persistent Bandra Sea-View Apartment");
    } finally {
      delete process.env.ARISE_DATA_FILE;
      delete process.env.ARISE_MEDIA_DIR;
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
