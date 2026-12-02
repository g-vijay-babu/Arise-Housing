import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";

process.env.SKIP_LISTEN = "true";
process.env.ALLOW_DEMO_OTP = "true";
process.env.ALLOW_DEMO_PAYMENTS = "true";

const { app } = await import("../src/server.js");

const STORE_PATH = path.join(process.cwd(), "data", "arise-store.json");
let originalStore = null;
let server;
let baseUrl;

before(async () => {
  try {
    originalStore = await fs.readFile(STORE_PATH, "utf8");
  } catch {
    originalStore = null;
  }
  await fs.rm(STORE_PATH, { force: true });

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  if (originalStore !== null) {
    await fs.writeFile(STORE_PATH, originalStore, "utf8");
  } else {
    await fs.rm(STORE_PATH, { force: true });
  }
});

async function api(pathname, options = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

test("full user & property lifecycle", async () => {
  // 1. Health & Regions
  const health = await api("/api/health");
  assert.equal(health.ok, true);
  assert.equal(health.data.ok, true);

  const locate = await api("/api/regions/locate?lat=12.9716&lng=77.5946");
  assert.equal(locate.ok, true);
  assert.equal(locate.data.region.cityId, "in-bengaluru");

  // 2. Listings
  const listingsRes = await api("/api/listings?cityId=in-bengaluru&countryCode=IN");
  assert.equal(listingsRes.ok, true);
  assert.ok(listingsRes.data.listings.length > 0);
  const firstListingId = listingsRes.data.listings[0].id;

  // 3. OTP Signup & Verify as Tenant/Buyer
  const otpReq = await api("/api/auth/request-otp", {
    method: "POST",
    body: JSON.stringify({
      channel: "gmail",
      identifier: "tester@gmail.com",
      userType: "TENANT_BUYER",
      mode: "signup",
      fullName: "Test Seeker",
      countryCode: "IN",
      cityId: "in-bengaluru",
    }),
  });
  assert.equal(otpReq.ok, true);
  assert.ok(otpReq.data.devOtpPreview);

  const verify = await api("/api/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({
      challengeId: otpReq.data.challengeId,
      code: otpReq.data.devOtpPreview,
    }),
  });
  assert.equal(verify.ok, true);
  assert.equal(verify.data.user.contactCredits, 3);
  const authHeaders = { Authorization: `Bearer ${verify.data.token}` };

  // 4. Wishlist toggle
  const wish = await api("/api/wishlist/toggle", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ listingId: firstListingId }),
  });
  assert.equal(wish.ok, true);
  assert.equal(wish.data.saved, true);

  // 5. Unlock contact, chat, visit, agreement
  const unlock = await api("/api/contacts/unlock", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ listingId: firstListingId }),
  });
  assert.equal(unlock.ok, true);
  assert.equal(unlock.data.contactCredits, 2);

  const msg = await api(`/api/listings/${firstListingId}/messages`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ text: "Is this available next month?" }),
  });
  assert.equal(msg.status, 201);
  assert.equal(msg.data.messages.length, 2);

  const visit = await api("/api/visits", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      listingId: firstListingId,
      date: "2026-12-10",
      timeSlot: "10:00 AM - 11:00 AM",
      visitType: "IN_PERSON",
    }),
  });
  assert.equal(visit.status, 201);
  assert.equal(visit.data.visit.status, "CONFIRMED");

  const agreement = await api("/api/agreements", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      listingId: firstListingId,
      moveInDate: "2027-01-01",
      durationMonths: 11,
    }),
  });
  assert.equal(agreement.status, 201);
  assert.equal(agreement.data.agreement.status, "DRAFT_READY");

  // 6. Purchase Credits
  const purchase = await api("/api/credits/purchase", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ planId: "starter" }),
  });
  assert.equal(purchase.ok, true);
  assert.equal(purchase.data.user.contactCredits, 7);

  // 7. Notifications
  const notifs = await api("/api/notifications", { headers: authHeaders });
  assert.equal(notifs.ok, true);
  assert.ok(notifs.data.notifications.length >= 3);

  // 8. Switch role to OWNER and create a listing
  const switchRole = await api("/api/auth/me", {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({ activeUserType: "OWNER" }),
  });
  assert.equal(switchRole.ok, true);
  assert.equal(switchRole.data.user.activeUserType, "OWNER");

  const createdListing = await api("/api/listings", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      title: "Cozy 2BHK Loft in Indiranagar",
      neighborhood: "Indiranagar",
      listingType: "RENT",
      price: 38000,
      bedrooms: 2,
      bathrooms: 2,
      areaSqft: 1100,
      furnished: "Fully Furnished",
      countryCode: "IN",
      cityId: "in-bengaluru",
    }),
  });
  assert.equal(createdListing.status, 201);
  assert.equal(createdListing.data.listing.furnished, "Fully Furnished");
});
