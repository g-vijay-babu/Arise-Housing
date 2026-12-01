import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { NextRequest } from "next/server";

process.env.ALLOW_DEMO_OTP = "true";
process.env.ALLOW_DEMO_PAYMENTS = "true";
process.env.ARISE_KMS_ACTIVE_KEY_VERSION = "v1";
process.env.ARISE_KMS_KEK_V1 = crypto.randomBytes(32).toString("base64");
process.env.ARISE_KMS_KEK_V2 = crypto.randomBytes(32).toString("base64");

import { decryptWithEnvelope, encryptWithEnvelope, rotateEnvelopeKey } from "../src/lib/crypto/envelope";
import { hashPasswordArgon2id, verifyPasswordArgon2id } from "../src/lib/crypto/password";
import { generateTotpCode } from "../src/lib/mfa/totp";
import { resetRateLimitsForTest } from "../src/lib/security/rate-limit";
import {
  bootstrapSuperAdmin,
  getSessionRecord,
  resetPlatformStoreForTest,
} from "../src/lib/store/platform-store";

import { GET as healthGet } from "../src/app/api/health/route";
import { GET as regionsGet } from "../src/app/api/regions/route";
import { GET as locateGet } from "../src/app/api/regions/locate/route";
import { POST as requestOtpPost } from "../src/app/api/auth/request-otp/route";
import { POST as verifyOtpPost } from "../src/app/api/auth/verify-otp/route";
import { GET as authMeGet, PATCH as authMePatch } from "../src/app/api/auth/me/route";
import { POST as authLogoutPost } from "../src/app/api/auth/logout/route";
import { GET as listingsGet, POST as listingsPost } from "../src/app/api/listings/route";
import { GET as listingByIdGet } from "../src/app/api/listings/[id]/route";
import { POST as wishlistPost } from "../src/app/api/wishlist/toggle/route";
import { POST as creditsPurchasePost } from "../src/app/api/credits/purchase/route";
import { POST as contactsUnlockPost } from "../src/app/api/contacts/unlock/route";
import { POST as messagesPost } from "../src/app/api/listings/[id]/messages/route";
import { POST as visitsPost } from "../src/app/api/visits/route";
import { POST as agreementsPost } from "../src/app/api/agreements/route";
import { GET as notificationsGet } from "../src/app/api/notifications/route";

import { POST as adminLoginPost } from "../src/app/api/admin-auth/login/route";
import { POST as adminFallbackOtpPost } from "../src/app/api/admin-auth/fallback-otp/route";
import { POST as adminVerifyMfaPost } from "../src/app/api/admin-auth/verify-mfa/route";
import { GET as adminMeGet } from "../src/app/api/admin-auth/me/route";
import { POST as adminLogoutPost } from "../src/app/api/admin-auth/logout/route";
import { POST as adminReauthPost } from "../src/app/api/admin-auth/reauth/route";
import { POST as adminApproveListingPost } from "../src/app/api/admin/listings/[id]/approve/route";
import { GET as superCountriesGet, POST as superCountriesPost } from "../src/app/api/super-admin/countries/route";
import { POST as superCreateAdminPost } from "../src/app/api/super-admin/admins/route";
import { POST as superRevokePost } from "../src/app/api/super-admin/sessions/revoke/route";
import { GET as superAuditGet } from "../src/app/api/super-admin/audit/route";

function makeReq(urlPath: string, init?: { method?: string; body?: unknown; headers?: Record<string, string> }) {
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

describe("Phase 1 Foundation — Crypto, India Lock, Mandatory MFA, RBAC & Option C", () => {
  beforeEach(() => {
    resetPlatformStoreForTest();
    resetRateLimitsForTest();
    process.env.ARISE_KMS_ACTIVE_KEY_VERSION = "v1";
  });

  it("encrypts with AES-256-GCM envelope, enforces AAD binding, and rotates KEK versions", async () => {
    const aad = "mfa_methods:usr_1:totp";
    const cipherV1 = encryptWithEnvelope("JBSWY3DPEHPK3PXP", aad);
    const parsedV1 = JSON.parse(cipherV1);
    assert.equal(parsedV1.keyVersion, "v1");
    assert.equal(decryptWithEnvelope(cipherV1, aad), "JBSWY3DPEHPK3PXP");

    assert.throws(() => decryptWithEnvelope(cipherV1, "mfa_methods:usr_2:totp"), /AAD mismatch/);

    process.env.ARISE_KMS_ACTIVE_KEY_VERSION = "v2";
    const cipherV2 = rotateEnvelopeKey(cipherV1, aad);
    const parsedV2 = JSON.parse(cipherV2);
    assert.equal(parsedV2.keyVersion, "v2");
    assert.equal(decryptWithEnvelope(cipherV2, aad), "JBSWY3DPEHPK3PXP");

    const hash = await hashPasswordArgon2id("StrongAdminPass!2026");
    assert.ok(hash.startsWith("$argon2id$"));
    assert.equal(await verifyPasswordArgon2id("StrongAdminPass!2026", hash), true);
    assert.equal(await verifyPasswordArgon2id("WrongPassword!2026", hash), false);
  });

  it("enforces India-only launch lock across regions, signup, profile updates, and listing creation", async () => {
    const health = await jsonOf(await healthGet());
    assert.equal(health.ok, true);
    assert.equal(health.data.launchCountry, "IN");

    const regions = await jsonOf(await regionsGet(makeReq("/api/regions")));
    assert.equal(regions.ok, true);
    assert.equal(regions.data.countries.length, 1);
    assert.equal(regions.data.countries[0].code, "IN");

    const disabledSearch = await jsonOf(await regionsGet(makeReq("/api/regions?country=AE")));
    assert.equal(disabledSearch.data.countries.length, 0);

    const locate = await jsonOf(await locateGet(makeReq("/api/regions/locate?lat=12.9716&lng=77.5946")));
    assert.equal(locate.data.region.cityId, "in-bengaluru");

    // Direct API request attempting UAE signup must be blocked
    const uaeSignup = await jsonOf(
      await requestOtpPost(
        makeReq("/api/auth/request-otp", {
          method: "POST",
          body: {
            channel: "gmail",
            identifier: "blocked@gmail.com",
            userType: "TENANT_BUYER",
            mode: "signup",
            fullName: "Blocked User",
            countryCode: "AE",
            cityId: "ae-dubai",
          },
        })
      )
    );
    assert.equal(uaeSignup.status, 403);
    assert.equal(uaeSignup.data.code, "COUNTRY_DISABLED");
  });

  it("ports full buyer/owner lifecycle AND enforces Option C private draft gate", async () => {
    // 1. Buyer OTP signup & verify
    const otpReq = await jsonOf(
      await requestOtpPost(
        makeReq("/api/auth/request-otp", {
          method: "POST",
          body: {
            channel: "gmail",
            identifier: "buyer@gmail.com",
            userType: "TENANT_BUYER",
            mode: "signup",
            fullName: "Aarav Sharma",
            countryCode: "IN",
            cityId: "in-bengaluru",
          },
        })
      )
    );
    assert.equal(otpReq.ok, true);
    assert.ok(otpReq.data.devOtpPreview);

    const verify = await jsonOf(
      await verifyOtpPost(
        makeReq("/api/auth/verify-otp", {
          method: "POST",
          body: { challengeId: otpReq.data.challengeId, code: otpReq.data.devOtpPreview },
        })
      )
    );
    assert.equal(verify.ok, true);
    assert.equal(verify.data.user.contactCredits, 3);
    const buyerHeaders = { Authorization: `Bearer ${verify.data.token}` };

    // 2. Public listings (only published IN)
    const pubListings = await jsonOf(
      await listingsGet(makeReq("/api/listings?countryCode=IN&cityId=in-bengaluru"))
    );
    assert.equal(pubListings.ok, true);
    assert.ok(pubListings.data.listings.length >= 3);
    const firstId = pubListings.data.listings[0].id as string;

    // 3. Wishlist, contact unlock, chat, visit, agreement, credits, notifications
    const wish = await jsonOf(
      await wishlistPost(
        makeReq("/api/wishlist/toggle", {
          method: "POST",
          headers: buyerHeaders,
          body: { listingId: firstId },
        })
      )
    );
    assert.equal(wish.data.saved, true);

    const unlock = await jsonOf(
      await contactsUnlockPost(
        makeReq("/api/contacts/unlock", {
          method: "POST",
          headers: buyerHeaders,
          body: { listingId: firstId },
        })
      )
    );
    assert.equal(unlock.data.contactCredits, 2);

    const msg = await jsonOf(
      await messagesPost(
        makeReq(`/api/listings/${firstId}/messages`, {
          method: "POST",
          headers: buyerHeaders,
          body: { text: "Is this available next month?" },
        }),
        { params: Promise.resolve({ id: firstId }) }
      )
    );
    assert.equal(msg.status, 201);
    assert.equal(msg.data.messages.length, 2);

    const visit = await jsonOf(
      await visitsPost(
        makeReq("/api/visits", {
          method: "POST",
          headers: buyerHeaders,
          body: {
            listingId: firstId,
            date: "2026-12-15",
            timeSlot: "10:00 AM - 11:00 AM",
            visitType: "IN_PERSON",
          },
        })
      )
    );
    assert.equal(visit.status, 201);

    const agreement = await jsonOf(
      await agreementsPost(
        makeReq("/api/agreements", {
          method: "POST",
          headers: buyerHeaders,
          body: { listingId: firstId, moveInDate: "2027-01-01", durationMonths: 11 },
        })
      )
    );
    assert.equal(agreement.status, 201);
    assert.equal(agreement.data.agreement.status, "DRAFT_READY");

    const purchase = await jsonOf(
      await creditsPurchasePost(
        makeReq("/api/credits/purchase", {
          method: "POST",
          headers: buyerHeaders,
          body: { planId: "starter" },
        })
      )
    );
    assert.equal(purchase.data.user.contactCredits, 7);

    const notifs = await jsonOf(
      await notificationsGet(makeReq("/api/notifications", { headers: buyerHeaders }))
    );
    assert.ok(notifs.data.notifications.length >= 4);

    // 4. Region switch to disabled country must fail
    const badPatch = await jsonOf(
      await authMePatch(
        makeReq("/api/auth/me", {
          method: "PATCH",
          headers: buyerHeaders,
          body: { countryCode: "US", cityId: "us-new-york" },
        })
      )
    );
    assert.equal(badPatch.status, 403);

    // 5. Switch to OWNER and create private draft (Option C)
    const switchRole = await jsonOf(
      await authMePatch(
        makeReq("/api/auth/me", {
          method: "PATCH",
          headers: buyerHeaders,
          body: { activeUserType: "OWNER" },
        })
      )
    );
    assert.equal(switchRole.data.user.activeUserType, "OWNER");

    const draftRes = await jsonOf(
      await listingsPost(
        makeReq("/api/listings", {
          method: "POST",
          headers: buyerHeaders,
          body: {
            title: "Commercial Tech Loft in Indiranagar",
            neighborhood: "Indiranagar",
            category: "COMMERCIAL",
            listingType: "RENT",
            price: 95000,
            areaSqft: 2400,
            countryCode: "IN",
            cityId: "in-bengaluru",
          },
        })
      )
    );
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.data.listing.status, "DRAFT");
    assert.equal(draftRes.data.listing.verified, false);
    const draftId = draftRes.data.listing.id as string;

    // Draft MUST NOT appear in public search
    const afterDraftSearch = await jsonOf(
      await listingsGet(makeReq("/api/listings?q=Commercial+Tech+Loft"))
    );
    assert.equal(afterDraftSearch.data.listings.length, 0);

    // Guessed URL as unauthenticated user MUST return 404
    const unauthGuess = await jsonOf(
      await listingByIdGet(makeReq(`/api/listings/${draftId}`), {
        params: Promise.resolve({ id: draftId }),
      })
    );
    assert.equal(unauthGuess.status, 404);

    // Owner CAN view own draft
    const ownerPreview = await jsonOf(
      await listingByIdGet(makeReq(`/api/listings/${draftId}`, { headers: buyerHeaders }), {
        params: Promise.resolve({ id: draftId }),
      })
    );
    assert.equal(ownerPreview.status, 200);

    // Logout revokes session immediately
    await authLogoutPost(makeReq("/api/auth/logout", { method: "POST", headers: buyerHeaders }));
    const afterLogout = await jsonOf(
      await authMeGet(makeReq("/api/auth/me", { headers: buyerHeaders }))
    );
    assert.equal(afterLogout.status, 401);
  });

  it("enforces mandatory Admin & Super Admin 2FA, RBAC boundaries, session revocation & country activation gate", async () => {
    const superBoot = await bootstrapSuperAdmin({
      email: "super@ariseproperties.in",
      fullName: "Root Super Admin",
      password: "SuperSecurePassword!2026",
    });
    assert.equal(superBoot.ok, true);
    if (!superBoot.ok) return;

    // Bootstrap cannot run twice
    const secondBoot = await bootstrapSuperAdmin({
      email: "attacker@ariseproperties.in",
      fullName: "Attacker",
      password: "AttackerPassword!2026",
    });
    assert.equal(secondBoot.ok, false);

    // Step 1 password-only login issues NO session token
    const step1 = await jsonOf(
      await adminLoginPost(
        makeReq("/api/admin-auth/login", {
          method: "POST",
          body: {
            email: "super@ariseproperties.in",
            password: "SuperSecurePassword!2026",
            portalType: "SUPER_ADMIN",
          },
        })
      )
    );
    assert.equal(step1.ok, true);
    assert.equal(step1.data.mfaRequired, true);
    assert.equal(step1.data.token, undefined);

    // Super Admin cannot log into ADMIN portal with SUPER_ADMIN account
    const wrongPortal = await jsonOf(
      await adminLoginPost(
        makeReq("/api/admin-auth/login", {
          method: "POST",
          body: {
            email: "super@ariseproperties.in",
            password: "SuperSecurePassword!2026",
            portalType: "ADMIN",
          },
        })
      )
    );
    assert.equal(wrongPortal.status, 403);

    // Invalid TOTP code fails
    const badMfa = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: step1.data.challengeId,
            portalType: "SUPER_ADMIN",
            method: "TOTP",
            code: "000000",
          },
        })
      )
    );
    assert.equal(badMfa.status, 400);

    // Valid TOTP succeeds
    const nowStepMs = Date.now();
    const validTotp = generateTotpCode(superBoot.totpSecret, nowStepMs);
    const step2 = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: step1.data.challengeId,
            portalType: "SUPER_ADMIN",
            method: "TOTP",
            code: validTotp,
          },
        })
      )
    );
    assert.equal(step2.ok, true);
    assert.ok(step2.data.token);
    const superHeaders = { Authorization: `Bearer ${step2.data.token}` };

    // Reusing the same challenge fails
    const replayChallenge = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: step1.data.challengeId,
            portalType: "SUPER_ADMIN",
            method: "TOTP",
            code: validTotp,
          },
        })
      )
    );
    assert.equal(replayChallenge.status, 400);

    // Reusing the same TOTP time-step on a new login fails!
    const step1b = await jsonOf(
      await adminLoginPost(
        makeReq("/api/admin-auth/login", {
          method: "POST",
          body: {
            email: "super@ariseproperties.in",
            password: "SuperSecurePassword!2026",
            portalType: "SUPER_ADMIN",
          },
        })
      )
    );
    const reuseTotp = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: step1b.data.challengeId,
            portalType: "SUPER_ADMIN",
            method: "TOTP",
            code: validTotp,
          },
        })
      )
    );
    assert.equal(reuseTotp.status, 400);

    // Recovery code works once, reusing same recovery code fails!
    const recoveryCode = superBoot.recoveryCodes[0]!;
    const step2Rec = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: step1b.data.challengeId,
            portalType: "SUPER_ADMIN",
            method: "RECOVERY_CODE",
            code: recoveryCode,
          },
        })
      )
    );
    assert.equal(step2Rec.ok, true);

    const step1c = await jsonOf(
      await adminLoginPost(
        makeReq("/api/admin-auth/login", {
          method: "POST",
          body: {
            email: "super@ariseproperties.in",
            password: "SuperSecurePassword!2026",
            portalType: "SUPER_ADMIN",
          },
        })
      )
    );
    const reuseRecovery = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: step1c.data.challengeId,
            portalType: "SUPER_ADMIN",
            method: "RECOVERY_CODE",
            code: recoveryCode,
          },
        })
      )
    );
    assert.equal(reuseRecovery.status, 400);

    // Fallback OTP to pre-verified email works once
    const fallbackIssue = await jsonOf(
      await adminFallbackOtpPost(
        makeReq("/api/admin-auth/fallback-otp", {
          method: "POST",
          body: { challengeId: step1c.data.challengeId },
        })
      )
    );
    assert.equal(fallbackIssue.ok, true);

    // Create an ADMIN account via Super Admin
    const createAdmin = await jsonOf(
      await superCreateAdminPost(
        makeReq("/api/super-admin/admins", {
          method: "POST",
          headers: superHeaders,
          body: {
            email: "ops-admin@ariseproperties.in",
            fullName: "Operations Admin",
            password: "AdminPassword!2026",
            portalType: "ADMIN",
          },
        })
      )
    );
    assert.equal(createAdmin.status, 201);
    const adminSecret = new URL(createAdmin.data.otpAuthUri).searchParams.get("secret")!;

    // Admin signs in via /api/admin-auth (Step 1 + Step 2 TOTP)
    const adminStep1 = await jsonOf(
      await adminLoginPost(
        makeReq("/api/admin-auth/login", {
          method: "POST",
          body: {
            email: "ops-admin@ariseproperties.in",
            password: "AdminPassword!2026",
            portalType: "ADMIN",
          },
        })
      )
    );
    const adminStep2 = await jsonOf(
      await adminVerifyMfaPost(
        makeReq("/api/admin-auth/verify-mfa", {
          method: "POST",
          body: {
            challengeId: adminStep1.data.challengeId,
            portalType: "ADMIN",
            method: "TOTP",
            code: generateTotpCode(adminSecret),
          },
        })
      )
    );
    assert.equal(adminStep2.ok, true);
    const adminHeaders = { Authorization: `Bearer ${adminStep2.data.token}` };

    // Admin CANNOT access Super Admin endpoints (authenticated as ADMIN -> 403 Forbidden)
    const adminTriesSuperCountries = await jsonOf(
      await superCountriesGet(makeReq("/api/super-admin/countries", { headers: adminHeaders }))
    );
    assert.equal(adminTriesSuperCountries.status, 403);

    const adminTriesAudit = await jsonOf(
      await superAuditGet(makeReq("/api/super-admin/audit", { headers: adminHeaders }))
    );
    assert.equal(adminTriesAudit.status, 403);

    // Unauthenticated access to Super Admin endpoint -> 401
    const unauthSuperAudit = await jsonOf(
      await superAuditGet(makeReq("/api/super-admin/audit"))
    );
    assert.equal(unauthSuperAudit.status, 401);

    // Country activation fails if checklist incomplete
    const incompleteCountry = await jsonOf(
      await superCountriesPost(
        makeReq("/api/super-admin/countries", {
          method: "POST",
          headers: superHeaders,
          body: {
            countryCode: "AE",
            checklist: {
              legalFrameworkApproved: true,
              verificationProcessApproved: false,
              identityRulesApproved: true,
              documentRulesApproved: true,
              registryIntegrationsApproved: true,
              addressFormatApproved: true,
              currencyApproved: true,
              paymentProvidersApproved: true,
              taxRulesApproved: true,
              agreementRulesApproved: true,
              privacyRulesApproved: true,
              localSupportReady: true,
            },
          },
        })
      )
    );
    assert.equal(incompleteCountry.status, 400);

    // Stale re-auth blocks Super Admin critical action until fresh TOTP re-auth
    const meCheck = await jsonOf(
      await adminMeGet(makeReq("/api/admin-auth/me?portal=SUPER_ADMIN", { headers: superHeaders }))
    );
    assert.equal(meCheck.ok, true);
    // Simulate stale reauth timestamp on server session
    const payload = JSON.parse(
      Buffer.from(step2.data.token.split(".")[1]!, "base64url").toString("utf8")
    );
    const ses = getSessionRecord(payload.sid)!;
    ses.reauthVerifiedAt = new Date(Date.now() - 20 * 60 * 1000).toISOString();

    const staleAttempt = await jsonOf(
      await superRevokePost(
        makeReq("/api/super-admin/sessions/revoke", {
          method: "POST",
          headers: superHeaders,
          body: { targetUserId: createAdmin.data.userId, reason: "Testing stale reauth" },
        })
      )
    );
    assert.equal(staleAttempt.status, 403);
    assert.equal(staleAttempt.data.code, "REAUTH_REQUIRED");

    // Fresh TOTP reauth (step + 1) restores critical action capability
    const freshTotp = generateTotpCode(superBoot.totpSecret, nowStepMs + 30_000);
    const reauth = await jsonOf(
      await adminReauthPost(
        makeReq("/api/admin-auth/reauth", {
          method: "POST",
          headers: superHeaders,
          body: { code: freshTotp },
        })
      )
    );
    assert.equal(reauth.ok, true);

    // Suspend & revoke Admin sessions immediately
    const revokeRes = await jsonOf(
      await superRevokePost(
        makeReq("/api/super-admin/sessions/revoke", {
          method: "POST",
          headers: superHeaders,
          body: { targetUserId: createAdmin.data.userId, reason: "Security drill revocation" },
        })
      )
    );
    assert.equal(revokeRes.ok, true);
    assert.equal(revokeRes.data.revokedSessions, 1);

    // Revoked Admin token immediately fails
    const revokedAdminMe = await jsonOf(
      await adminMeGet(makeReq("/api/admin-auth/me?portal=ADMIN", { headers: adminHeaders }))
    );
    assert.equal(revokedAdminMe.status, 401);

    // Super Admin can approve a private draft listing and publish it
    const ownerOtp = await jsonOf(
      await requestOtpPost(
        makeReq("/api/auth/request-otp", {
          method: "POST",
          body: {
            channel: "gmail",
            identifier: "owner2@gmail.com",
            userType: "OWNER",
            mode: "signup",
            fullName: "Owner Two",
            countryCode: "IN",
            cityId: "in-mumbai",
          },
        })
      )
    );
    const ownerVerify = await jsonOf(
      await verifyOtpPost(
        makeReq("/api/auth/verify-otp", {
          method: "POST",
          body: { challengeId: ownerOtp.data.challengeId, code: ownerOtp.data.devOtpPreview },
        })
      )
    );
    const ownerHeaders = { Authorization: `Bearer ${ownerVerify.data.token}` };
    const draft = await jsonOf(
      await listingsPost(
        makeReq("/api/listings", {
          method: "POST",
          headers: ownerHeaders,
          body: {
            title: "Industrial Warehouse Bhiwandi",
            neighborhood: "Bhiwandi Logistics Park",
            category: "INDUSTRIAL",
            listingType: "RENT",
            price: 180000,
            areaSqft: 8500,
            countryCode: "IN",
            cityId: "in-mumbai",
          },
        })
      )
    );
    assert.equal(draft.data.listing.status, "DRAFT");

    const approved = await jsonOf(
      await adminApproveListingPost(
        makeReq(`/api/admin/listings/${draft.data.listing.id}/approve`, {
          method: "POST",
          headers: superHeaders,
        }),
        { params: Promise.resolve({ id: draft.data.listing.id }) }
      )
    );
    assert.equal(approved.ok, true);
    assert.equal(approved.data.listing.status, "PUBLISHED");

    // Logout Super Admin revokes session
    await adminLogoutPost(
      makeReq("/api/admin-auth/logout", {
        method: "POST",
        headers: superHeaders,
        body: { portalType: "SUPER_ADMIN" },
      })
    );
    const superAfterLogout = await jsonOf(
      await adminMeGet(makeReq("/api/admin-auth/me?portal=SUPER_ADMIN", { headers: superHeaders }))
    );
    assert.equal(superAfterLogout.status, 401);
  });
});
