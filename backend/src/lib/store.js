import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SEED_LISTINGS } from "../data/listings.js";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "arise-store.json");

let writeQueue = Promise.resolve();

const INITIAL_STORE = {
  users: [],
  otpChallenges: [],
  customListings: [],
  wishlists: {},
  unlockedContacts: {},
  messages: {},
  visits: [],
  agreements: [],
  notifications: {},
};

async function ensureStoreFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    await fs.writeFile(STORE_PATH, JSON.stringify(INITIAL_STORE, null, 2), "utf8");
  }
}

async function readStore() {
  await ensureStoreFile();
  const raw = await fs.readFile(STORE_PATH, "utf8");
  try {
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      otpChallenges: Array.isArray(parsed.otpChallenges) ? parsed.otpChallenges : [],
      customListings: Array.isArray(parsed.customListings) ? parsed.customListings : [],
      wishlists: parsed.wishlists && typeof parsed.wishlists === "object" ? parsed.wishlists : {},
      unlockedContacts:
        parsed.unlockedContacts && typeof parsed.unlockedContacts === "object"
          ? parsed.unlockedContacts
          : {},
      messages: parsed.messages && typeof parsed.messages === "object" ? parsed.messages : {},
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      agreements: Array.isArray(parsed.agreements) ? parsed.agreements : [],
      notifications:
        parsed.notifications && typeof parsed.notifications === "object"
          ? parsed.notifications
          : {},
    };
  } catch {
    return { ...INITIAL_STORE };
  }
}

function runSerialized(fn) {
  const task = writeQueue.then(async () => {
    const current = await readStore();
    const { next, result } = await fn(current);
    if (next) {
      const now = Date.now();
      const prunedChallenges = next.otpChallenges.filter((c) => {
        const exp = new Date(c.expiresAt).getTime();
        return now - exp < 60 * 60 * 1000;
      });
      const payload = { ...next, otpChallenges: prunedChallenges };
      const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(payload, null, 2), "utf8");
      await fs.rename(tmpPath, STORE_PATH);
    }
    return result;
  });

  writeQueue = task.catch(() => undefined);
  return task;
}

export function toPublicUser(user, store = null) {
  const wishlistIds = store?.wishlists?.[user.id] ?? [];
  const unlockedIds = store?.unlockedContacts?.[user.id] ?? [];
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    activeUserType: user.activeUserType,
    roles: user.roles,
    countryCode: user.countryCode,
    countryName: user.countryName,
    cityId: user.cityId,
    cityName: user.cityName,
    contactCredits: user.contactCredits,
    verifiedChannels: user.verifiedChannels,
    wishlistIds,
    unlockedListingIds: unlockedIds,
    createdAt: user.createdAt,
  };
}

export async function findUserByIdentifier(channel, identifier) {
  const store = await readStore();
  const isEmailLike = channel === "gmail" || channel === "email";
  return (
    store.users.find((u) =>
      isEmailLike ? u.email === identifier : u.phone === identifier
    ) ?? null
  );
}

export async function findUserById(userId) {
  const store = await readStore();
  const user = store.users.find((u) => u.id === userId) ?? null;
  return { user, store };
}

export async function createOtpChallenge(challenge) {
  return runSerialized(async (store) => ({
    next: { ...store, otpChallenges: [...store.otpChallenges, challenge] },
    result: challenge,
  }));
}

export async function getRecentOtpChallenges(identifier, windowMs) {
  const store = await readStore();
  const cutoff = Date.now() - windowMs;
  return store.otpChallenges.filter(
    (c) => c.identifier === identifier && new Date(c.createdAt).getTime() >= cutoff
  );
}

export async function findOtpChallengeById(challengeId) {
  const store = await readStore();
  return store.otpChallenges.find((c) => c.id === challengeId) ?? null;
}

export async function incrementOtpAttempts(challengeId) {
  return runSerialized(async (store) => {
    let updated = null;
    const otpChallenges = store.otpChallenges.map((c) => {
      if (c.id !== challengeId) return c;
      updated = { ...c, attempts: c.attempts + 1 };
      return updated;
    });
    return { next: { ...store, otpChallenges }, result: updated };
  });
}

export async function consumeOtpChallenge(challengeId) {
  const now = new Date().toISOString();
  await runSerialized(async (store) => ({
    next: {
      ...store,
      otpChallenges: store.otpChallenges.map((c) =>
        c.id === challengeId ? { ...c, consumedAt: now } : c
      ),
    },
    result: undefined,
  }));
}

export async function upsertUserFromOtp(params) {
  return runSerialized(async (store) => {
    const now = new Date().toISOString();
    const isEmailLike = params.channel === "gmail" || params.channel === "email";
    const existing = store.users.find((u) =>
      isEmailLike ? u.email === params.identifier : u.phone === params.identifier
    );

    if (existing) {
      const roles = existing.roles.includes(params.userType)
        ? existing.roles
        : [...existing.roles, params.userType];
      const verifiedChannels = existing.verifiedChannels.includes(params.channel)
        ? existing.verifiedChannels
        : [...existing.verifiedChannels, params.channel];

      const updated = {
        ...existing,
        fullName: params.fullName?.trim() || existing.fullName,
        activeUserType: params.userType,
        roles,
        countryCode: params.countryCode,
        countryName: params.countryName,
        cityId: params.cityId,
        cityName: params.cityName,
        verifiedChannels,
        updatedAt: now,
      };
      const users = store.users.map((u) => (u.id === existing.id ? updated : u));
      const nextStore = { ...store, users };
      return { next: nextStore, result: toPublicUser(updated, nextStore) };
    }

    const created = {
      id: `usr_${crypto.randomUUID()}`,
      fullName: params.fullName?.trim() || "Arise Member",
      email: isEmailLike ? params.identifier : null,
      phone: !isEmailLike ? params.identifier : null,
      activeUserType: params.userType,
      roles: [params.userType],
      countryCode: params.countryCode,
      countryName: params.countryName,
      cityId: params.cityId,
      cityName: params.cityName,
      contactCredits: params.userType === "TENANT_BUYER" ? 3 : 0,
      verifiedChannels: [params.channel],
      createdAt: now,
      updatedAt: now,
    };

    const nextStore = { ...store, users: [...store.users, created] };
    return { next: nextStore, result: toPublicUser(created, nextStore) };
  });
}

export async function updateUserPreferences(userId, updates) {
  return runSerialized(async (store) => {
    let updatedUser = null;
    const now = new Date().toISOString();
    const users = store.users.map((u) => {
      if (u.id !== userId) return u;
      const nextRoles =
        updates.activeUserType && !u.roles.includes(updates.activeUserType)
          ? [...u.roles, updates.activeUserType]
          : u.roles;

      updatedUser = {
        ...u,
        countryCode: updates.countryCode ?? u.countryCode,
        countryName: updates.countryName ?? u.countryName,
        cityId: updates.cityId ?? u.cityId,
        cityName: updates.cityName ?? u.cityName,
        activeUserType: updates.activeUserType ?? u.activeUserType,
        roles: nextRoles,
        updatedAt: now,
      };
      return updatedUser;
    });

    const nextStore = { ...store, users };
    return {
      next: nextStore,
      result: updatedUser ? toPublicUser(updatedUser, nextStore) : null,
    };
  });
}

export async function getAllListings() {
  const store = await readStore();
  return [...store.customListings, ...SEED_LISTINGS];
}

export async function createListing(listing) {
  return runSerialized(async (store) => ({
    next: { ...store, customListings: [listing, ...store.customListings] },
    result: listing,
  }));
}

export async function toggleWishlistItem(userId, listingId) {
  return runSerialized(async (store) => {
    const current = Array.isArray(store.wishlists[userId]) ? store.wishlists[userId] : [];
    const exists = current.includes(listingId);
    const nextIds = exists
      ? current.filter((id) => id !== listingId)
      : [...current, listingId];
    const wishlists = { ...store.wishlists, [userId]: nextIds };
    return {
      next: { ...store, wishlists },
      result: { saved: !exists, wishlistIds: nextIds },
    };
  });
}

export async function unlockListingContact(userId, listingId) {
  return runSerialized(async (store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) return { result: { ok: false, status: 404, error: "User not found." } };

    const unlocked = Array.isArray(store.unlockedContacts[userId])
      ? store.unlockedContacts[userId]
      : [];

    if (unlocked.includes(listingId)) {
      return {
        result: {
          ok: true,
          alreadyUnlocked: true,
          contactCredits: user.contactCredits,
          unlockedListingIds: unlocked,
        },
      };
    }

    if (user.contactCredits < 1) {
      return {
        result: {
          ok: false,
          status: 402,
          code: "INSUFFICIENT_CREDITS",
          error: "No contact credits available. Purchase a Contact Plan to unlock owner chat.",
        },
      };
    }

    const updatedUser = {
      ...user,
      contactCredits: user.contactCredits - 1,
      updatedAt: new Date().toISOString(),
    };
    const nextUnlocked = [...unlocked, listingId];
    const nextStore = {
      ...store,
      users: store.users.map((u) => (u.id === userId ? updatedUser : u)),
      unlockedContacts: { ...store.unlockedContacts, [userId]: nextUnlocked },
      notifications: appendNotification(store.notifications, userId, {
        title: "Owner Contact Unlocked",
        body: `You unlocked owner contact for listing ${listingId}. Chat & visit scheduling are now active.`,
      }),
    };

    return {
      next: nextStore,
      result: {
        ok: true,
        alreadyUnlocked: false,
        contactCredits: updatedUser.contactCredits,
        unlockedListingIds: nextUnlocked,
      },
    };
  });
}

function appendNotification(notificationsMap, userId, { title, body }) {
  const existing = Array.isArray(notificationsMap?.[userId]) ? notificationsMap[userId] : [];
  const item = {
    id: `notif_${crypto.randomUUID().slice(0, 8)}`,
    title,
    body,
    read: false,
    createdAt: new Date().toISOString(),
  };
  return {
    ...notificationsMap,
    [userId]: [item, ...existing].slice(0, 30),
  };
}

export async function addContactCredits(userId, creditsToAdd, planName) {
  return runSerialized(async (store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) return { result: null };
    const updatedUser = {
      ...user,
      contactCredits: (user.contactCredits || 0) + creditsToAdd,
      updatedAt: new Date().toISOString(),
    };
    const nextStore = {
      ...store,
      users: store.users.map((u) => (u.id === userId ? updatedUser : u)),
      notifications: appendNotification(store.notifications, userId, {
        title: "Contact Credits Added",
        body: `Added ${creditsToAdd} contact credits (${planName}). New balance: ${updatedUser.contactCredits}.`,
      }),
    };
    return { next: nextStore, result: toPublicUser(updatedUser, nextStore) };
  });
}

export async function getListingMessages(userId, listingId) {
  const store = await readStore();
  const key = `${userId}:${listingId}`;
  return Array.isArray(store.messages[key]) ? store.messages[key] : [];
}

export async function addListingMessage(userId, listingId, text, listing) {
  return runSerialized(async (store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) return { result: { ok: false, status: 404, error: "User not found." } };
    const unlocked = Array.isArray(store.unlockedContacts[userId])
      ? store.unlockedContacts[userId]
      : [];
    if (!unlocked.includes(listingId)) {
      return {
        result: {
          ok: false,
          status: 403,
          error: "Unlock owner contact first to start chatting.",
        },
      };
    }

    const key = `${userId}:${listingId}`;
    const existing = Array.isArray(store.messages[key]) ? store.messages[key] : [];
    const userMsg = {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      senderName: user.fullName,
      senderRole: "SEEKER",
      text,
      createdAt: new Date().toISOString(),
    };
    const nextThread = [...existing, userMsg];

    // If this is the first message, add an instant owner-approved acknowledgement
    if (existing.length === 0) {
      nextThread.push({
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        senderName: listing?.ownerName || "Property Owner",
        senderRole: "OWNER",
        text: `Hi ${user.fullName}, thanks for reaching out about "${listing?.title || "this property"}". Feel free to schedule a visit or ask any questions here!`,
        createdAt: new Date(Date.now() + 500).toISOString(),
      });
    }

    const nextStore = {
      ...store,
      messages: { ...store.messages, [key]: nextThread },
    };
    return { next: nextStore, result: { ok: true, messages: nextThread } };
  });
}

export async function getUserVisits(userId) {
  const store = await readStore();
  return store.visits.filter((v) => v.userId === userId);
}

export async function createVisitSchedule(userId, payload) {
  return runSerialized(async (store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) return { result: null };
    const visit = {
      id: `vst_${crypto.randomUUID().slice(0, 8)}`,
      userId,
      userName: user.fullName,
      listingId: payload.listingId,
      listingTitle: payload.listingTitle,
      date: payload.date,
      timeSlot: payload.timeSlot,
      visitType: payload.visitType,
      notes: payload.notes || "",
      status: "CONFIRMED",
      createdAt: new Date().toISOString(),
    };
    const nextStore = {
      ...store,
      visits: [visit, ...store.visits],
      notifications: appendNotification(store.notifications, userId, {
        title: "Property Visit Scheduled",
        body: `${payload.visitType === "VIDEO_TOUR" ? "Video Tour" : "In-Person Visit"} confirmed for ${payload.listingTitle} on ${payload.date} (${payload.timeSlot}).`,
      }),
    };
    return { next: nextStore, result: visit };
  });
}

export async function getUserAgreements(userId) {
  const store = await readStore();
  return store.agreements.filter((a) => a.userId === userId);
}

export async function createAgreementRequest(userId, payload) {
  return runSerialized(async (store) => {
    const user = store.users.find((u) => u.id === userId);
    if (!user) return { result: null };
    const agreement = {
      id: `agr_${crypto.randomUUID().slice(0, 8)}`,
      userId,
      userName: user.fullName,
      listingId: payload.listingId,
      listingTitle: payload.listingTitle,
      ownerName: payload.ownerName,
      agreementType: payload.agreementType,
      moveInDate: payload.moveInDate,
      durationMonths: payload.durationMonths,
      notes: payload.notes || "",
      status: "DRAFT_READY",
      createdAt: new Date().toISOString(),
    };
    const nextStore = {
      ...store,
      agreements: [agreement, ...store.agreements],
      notifications: appendNotification(store.notifications, userId, {
        title: "Agreement Draft Ready",
        body: `Your ${payload.agreementType === "SALE" ? "Sale" : "Rental"} Agreement draft for ${payload.listingTitle} is ready for review.`,
      }),
    };
    return { next: nextStore, result: agreement };
  });
}

export async function getUserNotifications(userId) {
  const store = await readStore();
  return Array.isArray(store.notifications[userId]) ? store.notifications[userId] : [];
}

export async function markNotificationsRead(userId) {
  return runSerialized(async (store) => {
    const current = Array.isArray(store.notifications[userId]) ? store.notifications[userId] : [];
    const updated = current.map((n) => ({ ...n, read: true }));
    return {
      next: {
        ...store,
        notifications: { ...store.notifications, [userId]: updated },
      },
      result: updated,
    };
  });
}
