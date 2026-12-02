import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { z } from "zod";
import {
  COUNTRIES,
  findNearestRegion,
  resolveRegion,
  searchRegions,
} from "./data/regions.js";
import { filterListings } from "./data/listings.js";
import {
  createSalt,
  deliverOtp,
  generateOtpCode,
  hashOtp,
  maskIdentifier,
  normalizeIdentifier,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  verifyOtpHash,
} from "./lib/otp.js";
import {
  clearSessionCookie,
  createSessionToken,
  getSessionFromRequest,
  setSessionCookie,
} from "./lib/session.js";
import {
  addContactCredits,
  addListingMessage,
  consumeOtpChallenge,
  createAgreementRequest,
  createListing,
  createOtpChallenge,
  createVisitSchedule,
  findOtpChallengeById,
  findUserById,
  findUserByIdentifier,
  getAllListings,
  getListingMessages,
  getRecentOtpChallenges,
  getUserAgreements,
  getUserNotifications,
  getUserVisits,
  incrementOtpAttempts,
  markNotificationsRead,
  toPublicUser,
  toggleWishlistItem,
  unlockListingContact,
  updateUserPreferences,
  upsertUserFromOtp,
} from "./lib/store.js";

dotenv.config({ path: ".env.local" });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIR = path.resolve(__dirname, "../../frontend");

const app = express();
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Health endpoint
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "arise-global-homes-api" });
});

// Regions & Geolocation matching
app.get("/api/regions", (req, res) => {
  const query = String(req.query.q || "");
  const country = String(req.query.country || "");
  const countries = query || country ? searchRegions(query, country) : COUNTRIES;
  res.json({ countries, totalCountries: COUNTRIES.length });
});

app.get("/api/regions/locate", (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: "Valid lat and lng coordinates are required." });
  }
  const nearest = findNearestRegion(lat, lng);
  return res.json({ region: nearest });
});

// Listings scoped to detected/selected area
app.get("/api/listings", async (req, res) => {
  const all = await getAllListings();
  const listings = filterListings(all, {
    cityId: req.query.cityId ? String(req.query.cityId) : "",
    countryCode: req.query.countryCode ? String(req.query.countryCode) : "",
    listingType: req.query.listingType ? String(req.query.listingType) : "ALL",
    maxPrice: req.query.maxPrice,
    q: req.query.q ? String(req.query.q) : "",
  });
  res.json({ listings, count: listings.length });
});

const CreateListingSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters."),
  neighborhood: z.string().trim().min(2, "Neighborhood / address is required."),
  listingType: z.enum(["RENT", "SALE"]),
  price: z.coerce.number().positive("Price must be greater than zero."),
  bedrooms: z.coerce.number().int().min(1).max(12),
  bathrooms: z.coerce.number().min(1).max(12),
  areaSqft: z.coerce.number().int().min(150),
  furnished: z.string().trim().default("Semi-Furnished"),
  amenities: z.array(z.string()).default(["Verified Listing"]),
  countryCode: z.string().min(2),
  cityId: z.string().min(2),
});

app.post("/api/listings", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: "Please log in first to post a property." });
  }
  const { user } = await findUserById(session.userId);
  if (!user) {
    return res.status(401).json({ error: "Session user not found." });
  }
  if (user.activeUserType !== "OWNER") {
    return res
      .status(403)
      .json({ error: "Switch role to Property Owner to upload a property." });
  }

  const parsed = CreateListingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid listing." });
  }

  const region = resolveRegion(parsed.data.countryCode, parsed.data.cityId);
  if (!region) {
    return res.status(400).json({ error: "Invalid region selected." });
  }

  const created = await createListing({
    id: `prop_${crypto.randomUUID().slice(0, 8)}`,
    countryCode: region.countryCode,
    cityId: region.cityId,
    cityName: region.cityName,
    neighborhood: parsed.data.neighborhood,
    listingType: parsed.data.listingType,
    title: parsed.data.title,
    price: parsed.data.price,
    currencySymbol: region.currencySymbol,
    priceSuffix: parsed.data.listingType === "RENT" ? "/mo" : "",
    bedrooms: parsed.data.bedrooms,
    bathrooms: parsed.data.bathrooms,
    areaSqft: parsed.data.areaSqft,
    furnished: parsed.data.furnished,
    amenities: parsed.data.amenities,
    ownerName: user.fullName,
    verified: true,
    accent: "from-purple-700 to-indigo-800",
  });

  return res.status(201).json({ listing: created });
});

// OTP Authentication
const RequestOtpSchema = z.object({
  channel: z.enum(["phone", "gmail", "email"]),
  identifier: z.string().min(3, "Contact detail is required."),
  userType: z.enum(["OWNER", "TENANT_BUYER"]),
  mode: z.enum(["signup", "login"]),
  fullName: z.string().trim().optional(),
  countryCode: z.string().min(2),
  cityId: z.string().min(2),
});

app.post("/api/auth/request-otp", async (req, res) => {
  const parsed = RequestOtpSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid input." });
  }

  const { channel, identifier, userType, mode, fullName, countryCode, cityId } = parsed.data;
  const region = resolveRegion(countryCode, cityId);
  if (!region) {
    return res.status(400).json({ error: "Please select a valid country and city/region." });
  }

  if (mode === "signup" && (!fullName || fullName.trim().length < 2)) {
    return res.status(400).json({ error: "Please enter your full name to sign up." });
  }

  const normalized = normalizeIdentifier(channel, identifier, region.dialCode);
  if (!normalized.ok) {
    return res.status(400).json({ error: normalized.error });
  }

  const existingUser = await findUserByIdentifier(channel, normalized.value);

  if (mode === "signup" && existingUser && existingUser.roles.includes(userType)) {
    return res.status(409).json({
      error: `An account with this ${channel === "phone" ? "phone number" : "Gmail/email"} already exists. Please switch to Login.`,
      code: "ACCOUNT_EXISTS",
    });
  }

  if (mode === "login" && !existingUser) {
    return res.status(404).json({
      error: `No account found for this ${channel === "phone" ? "phone number" : "Gmail/email"}. Please Sign Up first.`,
      code: "ACCOUNT_NOT_FOUND",
    });
  }

  const recentChallenges = await getRecentOtpChallenges(normalized.value, 15 * 60 * 1000);
  if (recentChallenges.length >= 8) {
    return res.status(429).json({ error: "Too many OTP requests. Please try again later." });
  }

  const latest = recentChallenges[recentChallenges.length - 1];
  if (latest) {
    const elapsedMs = Date.now() - new Date(latest.createdAt).getTime();
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      return res.status(429).json({
        error: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
        retryAfterSeconds,
      });
    }
  }

  const code = generateOtpCode();
  const salt = createSalt();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  const challenge = await createOtpChallenge({
    id: `otp_${crypto.randomUUID()}`,
    identifier: normalized.value,
    channel,
    userType,
    mode,
    fullName: mode === "signup" ? fullName?.trim() ?? null : existingUser?.fullName ?? null,
    countryCode: region.countryCode,
    cityId: region.cityId,
    otpHash: hashOtp(code, salt),
    salt,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt: expiresAt.toISOString(),
    createdAt: now.toISOString(),
    consumedAt: null,
  });

  const delivery = await deliverOtp({ channel, identifier: normalized.value, code });

  return res.json({
    challengeId: challenge.id,
    channel,
    normalizedIdentifier: normalized.value,
    maskedIdentifier: maskIdentifier(channel, normalized.value),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    resendAfterSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    deliveredVia: delivery.deliveredVia,
    ...(delivery.devOtpPreview ? { devOtpPreview: delivery.devOtpPreview } : {}),
  });
});

const VerifyOtpSchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/, "Please enter the 6-digit verification code."),
});

app.post("/api/auth/verify-otp", async (req, res) => {
  const parsed = VerifyOtpSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid code." });
  }

  const challenge = await findOtpChallengeById(parsed.data.challengeId);
  if (!challenge) {
    return res.status(404).json({ error: "Verification session not found. Request a new OTP." });
  }
  if (challenge.consumedAt) {
    return res.status(400).json({ error: "This OTP has already been used." });
  }
  if (new Date(challenge.expiresAt).getTime() < Date.now()) {
    return res.status(400).json({ error: "This OTP has expired. Please request a new code." });
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    return res.status(429).json({ error: "Maximum attempts exceeded. Request a new OTP." });
  }

  const isMatch = verifyOtpHash(parsed.data.code, challenge.salt, challenge.otpHash);
  if (!isMatch) {
    const updated = await incrementOtpAttempts(challenge.id);
    const remaining = Math.max(0, challenge.maxAttempts - (updated?.attempts ?? challenge.attempts + 1));
    return res.status(400).json({
      error:
        remaining > 0
          ? `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
          : "Maximum attempts exceeded. Please request a new OTP.",
    });
  }

  const region = resolveRegion(challenge.countryCode, challenge.cityId);
  if (!region) {
    return res.status(400).json({ error: "Selected region is invalid." });
  }

  await consumeOtpChallenge(challenge.id);

  const publicUser = await upsertUserFromOtp({
    channel: challenge.channel,
    identifier: challenge.identifier,
    userType: challenge.userType,
    fullName: challenge.fullName,
    countryCode: region.countryCode,
    countryName: region.countryName,
    cityId: region.cityId,
    cityName: region.cityName,
  });

  const { token, expiresAt } = await createSessionToken({
    userId: publicUser.id,
    activeUserType: publicUser.activeUserType,
    countryCode: publicUser.countryCode,
    cityId: publicUser.cityId,
  });

  setSessionCookie(res, req, token, expiresAt);

  return res.json({ user: publicUser, token, expiresAt });
});

app.get("/api/auth/me", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ authenticated: false, user: null });
  }
  const { user, store } = await findUserById(session.userId);
  if (!user) {
    return res.status(401).json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: toPublicUser(user, store) });
});

const PatchProfileSchema = z.object({
  countryCode: z.string().min(2).optional(),
  cityId: z.string().min(2).optional(),
  activeUserType: z.enum(["OWNER", "TENANT_BUYER"]).optional(),
});

app.patch("/api/auth/me", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const parsed = PatchProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid payload." });
  }

  const updates = {};
  if (parsed.data.countryCode || parsed.data.cityId) {
    if (!parsed.data.countryCode || !parsed.data.cityId) {
      return res.status(400).json({ error: "Both countryCode and cityId are required." });
    }
    const region = resolveRegion(parsed.data.countryCode, parsed.data.cityId);
    if (!region) {
      return res.status(400).json({ error: "Invalid region selected." });
    }
    updates.countryCode = region.countryCode;
    updates.countryName = region.countryName;
    updates.cityId = region.cityId;
    updates.cityName = region.cityName;
  }
  if (parsed.data.activeUserType) {
    updates.activeUserType = parsed.data.activeUserType;
  }

  const updated = await updateUserPreferences(session.userId, updates);
  if (!updated) {
    return res.status(404).json({ error: "User not found." });
  }

  const { token, expiresAt } = await createSessionToken({
    userId: updated.id,
    activeUserType: updated.activeUserType,
    countryCode: updated.countryCode,
    cityId: updated.cityId,
  });
  setSessionCookie(res, req, token, expiresAt);

  return res.json({ user: updated, token, expiresAt });
});

app.post("/api/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post("/api/wishlist/toggle", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to save to wishlist." });
  const listingId = String(req.body?.listingId || "");
  if (!listingId) return res.status(400).json({ error: "listingId is required." });
  const result = await toggleWishlistItem(session.userId, listingId);
  return res.json(result);
});

app.post("/api/contacts/unlock", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to contact the owner." });
  const listingId = String(req.body?.listingId || "");
  if (!listingId) return res.status(400).json({ error: "listingId is required." });
  const outcome = await unlockListingContact(session.userId, listingId);
  if (!outcome.ok) {
    return res.status(outcome.status || 400).json({ error: outcome.error, code: outcome.code });
  }
  return res.json(outcome);
});

// Contact Credit Plans
const CREDIT_PLANS = [
  { id: "starter", name: "Starter Pack", credits: 5, priceDisplay: "$4 / ₹299", badge: "Popular" },
  { id: "plus", name: "Plus Pack", credits: 15, priceDisplay: "$9 / ₹699", badge: "Best Value" },
  { id: "pro", name: "Pro Relocator", credits: 35, priceDisplay: "$18 / ₹1,399", badge: "Priority" },
];

app.get("/api/credits/plans", (_req, res) => {
  res.json({ plans: CREDIT_PLANS });
});

app.post("/api/credits/purchase", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to add contact credits." });

  const allowDemo =
    process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_PAYMENTS === "true";
  if (!allowDemo) {
    return res.status(501).json({
      error: "Live payment gateway is not connected yet. Set ALLOW_DEMO_PAYMENTS=true for testing.",
    });
  }

  const planId = String(req.body?.planId || "");
  const plan = CREDIT_PLANS.find((p) => p.id === planId);
  if (!plan) {
    return res.status(400).json({ error: "Invalid credit plan selected." });
  }

  const user = await addContactCredits(session.userId, plan.credits, plan.name);
  if (!user) return res.status(404).json({ error: "User not found." });
  return res.json({ user, plan });
});

// Owner-Approved Chat Messages
app.get("/api/listings/:id/messages", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to view messages." });
  const messages = await getListingMessages(session.userId, req.params.id);
  return res.json({ messages });
});

const MessageSchema = z.object({
  text: z.string().trim().min(1, "Message cannot be empty.").max(1000),
});

app.post("/api/listings/:id/messages", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to send messages." });
  const parsed = MessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid message." });
  }
  const all = await getAllListings();
  const listing = all.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: "Listing not found." });

  const outcome = await addListingMessage(session.userId, req.params.id, parsed.data.text, listing);
  if (!outcome.ok) {
    return res.status(outcome.status || 400).json({ error: outcome.error });
  }
  return res.status(201).json({ messages: outcome.messages });
});

// Property Visit Scheduling
app.get("/api/visits", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to view visits." });
  const visits = await getUserVisits(session.userId);
  return res.json({ visits });
});

const VisitSchema = z.object({
  listingId: z.string().min(1),
  date: z.string().min(4, "Please choose a visit date."),
  timeSlot: z.string().min(2, "Please choose a time slot."),
  visitType: z.enum(["IN_PERSON", "VIDEO_TOUR"]).default("IN_PERSON"),
  notes: z.string().trim().max(400).optional(),
});

app.post("/api/visits", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to schedule a visit." });
  const parsed = VisitSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid visit details." });
  }
  const all = await getAllListings();
  const listing = all.find((l) => l.id === parsed.data.listingId);
  if (!listing) return res.status(404).json({ error: "Listing not found." });

  const visit = await createVisitSchedule(session.userId, {
    ...parsed.data,
    listingTitle: listing.title,
  });
  return res.status(201).json({ visit });
});

// Secure Rental & Sale Agreements
app.get("/api/agreements", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to view agreements." });
  const agreements = await getUserAgreements(session.userId);
  return res.json({ agreements });
});

const AgreementSchema = z.object({
  listingId: z.string().min(1),
  moveInDate: z.string().min(4, "Please choose a move-in or closing date."),
  durationMonths: z.coerce.number().int().min(1).max(120).default(11),
  notes: z.string().trim().max(500).optional(),
});

app.post("/api/agreements", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Please log in to request an agreement." });
  const parsed = AgreementSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid agreement details." });
  }
  const all = await getAllListings();
  const listing = all.find((l) => l.id === parsed.data.listingId);
  if (!listing) return res.status(404).json({ error: "Listing not found." });

  const agreement = await createAgreementRequest(session.userId, {
    ...parsed.data,
    listingTitle: listing.title,
    ownerName: listing.ownerName,
    agreementType: listing.listingType,
  });
  return res.status(201).json({ agreement });
});

// Instant Deal Notifications
app.get("/api/notifications", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Unauthorized" });
  const notifications = await getUserNotifications(session.userId);
  return res.json({ notifications });
});

app.post("/api/notifications/read", async (req, res) => {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Unauthorized" });
  const notifications = await markNotificationsRead(session.userId);
  return res.json({ notifications });
});

// Serve static frontend files when running locally / via Node
app.use(express.static(FRONTEND_DIR));
app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "index.html"));
});

const server =
  process.env.SKIP_LISTEN === "true"
    ? null
    : app.listen(PORT, () => {
        console.log(`Arise Global Homes API + Static Host running on http://localhost:${PORT}`);
      });

export { app, server };
