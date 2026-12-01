"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Compass,
  Heart,
  LogOut,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { CountryConfig, PropertyListingRecord, PublicUser } from "@/types/domain";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function MarketplaceClient({
  initialCountries,
  initialListings,
}: {
  initialCountries: CountryConfig[];
  initialListings: PropertyListingRecord[];
}) {
  const activeCountry = initialCountries[0];
  const cities = activeCountry?.cities ?? [];

  const [selectedCityId, setSelectedCityId] = useState<string>(cities[0]?.id ?? "in-bengaluru");
  const [listingType, setListingType] = useState<"ALL" | "RENT" | "SALE">("ALL");
  const [category, setCategory] = useState<"ALL" | "RESIDENTIAL" | "COMMERCIAL" | "INDUSTRIAL" | "LAND">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [listings, setListings] = useState<PropertyListingRecord[]>(initialListings);
  const [loadingListings, setLoadingListings] = useState(false);

  const [user, setUser] = useState<PublicUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [authChannel, setAuthChannel] = useState<"gmail" | "phone">("gmail");
  const [authUserType, setAuthUserType] = useState<"TENANT_BUYER" | "OWNER">("TENANT_BUYER");
  const [authFullName, setAuthFullName] = useState("");
  const [authIdentifier, setAuthIdentifier] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [draftOpen, setDraftOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftNeighborhood, setDraftNeighborhood] = useState("");
  const [draftPrice, setDraftPrice] = useState("45000");
  const [draftArea, setDraftArea] = useState("1200");
  const [draftPurpose, setDraftPurpose] = useState<"RENT" | "SALE">("RENT");
  const [draftCategory, setDraftCategory] = useState<"RESIDENTIAL" | "COMMERCIAL" | "INDUSTRIAL" | "LAND">("RESIDENTIAL");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) setUser(data.user);
      })
      .catch(() => null);
  }, []);

  async function refreshListings(nextCity = selectedCityId, nextType = listingType, nextCat = category, nextQ = searchQuery) {
    setLoadingListings(true);
    try {
      const params = new URLSearchParams({
        countryCode: "IN",
        cityId: nextCity,
        listingType: nextType,
        category: nextCat,
        q: nextQ,
      });
      const res = await fetch(`/api/listings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setListings(data.listings ?? []);
      }
    } finally {
      setLoadingListings(false);
    }
  }

  async function detectLocation() {
    if (!("geolocation" in navigator)) {
      setStatusBanner("Browser geolocation is unavailable. Select your Indian city manually.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await fetch(
          `/api/regions/locate?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.region?.cityId) {
            setSelectedCityId(data.region.cityId);
            setStatusBanner(`Location matched to ${data.region.cityName}, India.`);
            await refreshListings(data.region.cityId);
          }
        }
      },
      () => {
        setStatusBanner("Location permission declined. Showing verified India listings.");
      }
    );
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: authChannel,
          identifier: authIdentifier,
          userType: authUserType,
          mode: authMode,
          fullName: authMode === "signup" ? authFullName : undefined,
          countryCode: "IN",
          cityId: selectedCityId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Could not send OTP.");
        return;
      }
      setChallengeId(data.challengeId);
      setDevOtpHint(data.devOtpPreview ?? null);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Invalid OTP code.");
        return;
      }
      setUser(data.user);
      setAuthModalOpen(false);
      setChallengeId(null);
      setOtpCode("");
      setDevOtpHint(null);
      setStatusBanner(`Welcome, ${data.user.fullName}. Signed in to Arise Global Properties (India).`);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleToggleRole() {
    if (!user) return;
    const nextRole = user.activeUserType === "OWNER" ? "TENANT_BUYER" : "OWNER";
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeUserType: nextRole }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
      setStatusBanner(`Switched active role to ${nextRole === "OWNER" ? "Property Owner" : "Buyer / Tenant"}.`);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setStatusBanner("Signed out securely.");
  }

  async function handleCreateDraft(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: draftTitle,
        neighborhood: draftNeighborhood,
        category: draftCategory,
        listingType: draftPurpose,
        price: Number(draftPrice),
        areaSqft: Number(draftArea),
        countryCode: "IN",
        cityId: selectedCityId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusBanner(data.error || "Failed to save draft.");
      return;
    }
    setDraftOpen(false);
    setDraftTitle("");
    setDraftNeighborhood("");
    setStatusBanner(
      `Private draft ${data.listing.referenceNo} saved (status: ${data.listing.status}). Per Option C policy, it remains hidden from public search until verified and approved.`
    );
  }

  async function handleToggleWishlist(listingId: string) {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const res = await fetch("/api/wishlist/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser({ ...user, wishlistIds: data.wishlistIds });
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-800 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-slate-900 sm:text-base">
                ARISE GLOBAL PROPERTIES
              </div>
              <div className="text-xs font-medium text-indigo-700">
                Find · Connect · Move Forward
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 sm:inline-flex">
              🇮🇳 India Launch Active
            </span>

            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleRole}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {user.activeUserType === "OWNER" ? "Owner Mode" : `Buyer (${user.contactCredits} credits)`}
                </button>
                {user.activeUserType === "OWNER" && (
                  <button
                    type="button"
                    onClick={() => setDraftOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                  >
                    <PlusCircle className="h-4 w-4" /> New Draft
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-800 sm:text-sm"
              >
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero & Search Controls */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Option C Verified Publication Gate · India Only at Launch
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
              Trusted Real Estate Across India.
            </h1>
            <p className="mt-3 text-sm text-slate-300 sm:text-base">
              Residential, Commercial, Industrial, and Land properties. Drafts and pending submissions stay private until identity, documents, and ownership or representative authority are reviewed.
            </p>
          </div>

          <div className="mt-7 rounded-2xl border border-white/10 bg-white p-4 text-slate-900 shadow-xl">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  City (India Only)
                </label>
                <div className="mt-1 flex gap-1.5">
                  <select
                    aria-label="Select Indian city"
                    value={selectedCityId}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSelectedCityId(next);
                      refreshListings(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-600 focus:outline-none"
                  >
                    {cities.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.name} ({city.regionLabel})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={detectLocation}
                    title="Detect nearest Indian city"
                    className="rounded-lg border border-slate-300 px-2.5 text-slate-700 hover:bg-slate-100"
                  >
                    <Compass className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Category
                </label>
                <select
                  aria-label="Property category"
                  value={category}
                  onChange={(e) => {
                    const next = e.target.value as typeof category;
                    setCategory(next);
                    refreshListings(selectedCityId, listingType, next);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">All Categories</option>
                  <option value="RESIDENTIAL">Residential</option>
                  <option value="COMMERCIAL">Commercial</option>
                  <option value="INDUSTRIAL">Industrial</option>
                  <option value="LAND">Land &amp; Plots</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Purpose
                </label>
                <select
                  aria-label="Buy or Rent"
                  value={listingType}
                  onChange={(e) => {
                    const next = e.target.value as typeof listingType;
                    setListingType(next);
                    refreshListings(selectedCityId, next, category);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">Buy &amp; Rent</option>
                  <option value="RENT">Rent</option>
                  <option value="SALE">Buy</option>
                </select>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Search Locality or Amenities
                </label>
                <div className="mt-1 flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Indiranagar, Bandra, Villa, Warehouse..."
                      className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshListings()}
                    className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
                  >
                    Search
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Status Notice */}
      {statusBanner && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
          <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs font-semibold text-indigo-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Approved Public Listings */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Approved &amp; Published Properties ({listings.length})
            </h2>
            <p className="text-sm text-slate-600">
              Only listings approved under our 3-tier verification review appear here.
            </p>
          </div>
        </div>

        {loadingListings ? (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-2 text-base font-semibold text-slate-900">No published listings match your filters</h3>
            <p className="mt-1 text-sm text-slate-600">
              Try switching Indian cities or clearing your search query.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => {
              const isSaved = user?.wishlistIds.includes(item.id) ?? false;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {item.category} · {item.listingType}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(item.id)}
                        aria-label="Toggle wishlist"
                        className={`rounded-full p-1.5 ${
                          isSaved ? "text-rose-600 bg-rose-50" : "text-slate-400 hover:bg-slate-100"
                        }`}
                      >
                        <Heart className="h-4 w-4" fill={isSaved ? "currentColor" : "none"} />
                      </button>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                      {item.neighborhood}, {item.cityName}
                    </p>

                    <div className="mt-4 text-2xl font-bold text-indigo-900">
                      {formatInr(item.price)}
                      <span className="text-sm font-medium text-slate-500">{item.priceSuffix}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                      {item.bedrooms != null && <span>{item.bedrooms} Beds</span>}
                      {item.bathrooms != null && <span>· {item.bathrooms} Baths</span>}
                      <span>· {item.areaSqft} sq.ft</span>
                      <span>· {item.furnished}</span>
                    </div>
                  </div>

                  {/* Separate 3-tier verification indicators (never misleading title guarantee) */}
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                      {item.identityVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Identity
                        </span>
                      )}
                      {item.documentAuthenticityChecked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Docs Checked
                        </span>
                      )}
                      {item.ownershipAuthorityVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Authority
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-[11px] text-slate-400">
                      Ref: {item.referenceNo} · Owner: {item.ownerName}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <strong>ARISE GLOBAL PROPERTIES</strong> · Find · Connect · Move Forward · Operating in India (IN)
          </div>
          <div>
            Verification indicators reflect reviewed evidence only and do not constitute a legal guarantee of clear title.
          </div>
        </div>
      </footer>

      {/* Public OTP Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {authMode === "signup" ? "Create India Account" : "Sign In with OTP"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAuthModalOpen(false);
                  setChallengeId(null);
                  setAuthError(null);
                }}
                className="text-sm font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="mt-3 flex gap-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setChallengeId(null);
                }}
                className={`flex-1 rounded-md py-1.5 ${authMode === "signup" ? "bg-white shadow-sm" : "text-slate-600"}`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setChallengeId(null);
                }}
                className={`flex-1 rounded-md py-1.5 ${authMode === "login" ? "bg-white shadow-sm" : "text-slate-600"}`}
              >
                Login
              </button>
            </div>

            {authError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {authError}
              </div>
            )}

            {!challengeId ? (
              <form onSubmit={handleRequestOtp} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthUserType("TENANT_BUYER")}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      authUserType === "TENANT_BUYER"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 text-slate-700"
                    }`}
                  >
                    Buyer / Tenant
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthUserType("OWNER")}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      authUserType === "OWNER"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 text-slate-700"
                    }`}
                  >
                    Property Owner
                  </button>
                </div>

                {authMode === "signup" && (
                  <input
                    type="text"
                    required
                    value={authFullName}
                    onChange={(e) => setAuthFullName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                )}

                <div className="flex gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setAuthChannel("gmail")}
                    className={`flex-1 rounded-lg border py-1.5 ${
                      authChannel === "gmail" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200"
                    }`}
                  >
                    Gmail / Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthChannel("phone")}
                    className={`flex-1 rounded-lg border py-1.5 ${
                      authChannel === "phone" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200"
                    }`}
                  >
                    India Phone (+91)
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={authIdentifier}
                  onChange={(e) => setAuthIdentifier(e.target.value)}
                  placeholder={authChannel === "gmail" ? "name@gmail.com" : "+91 9876543210"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-lg bg-indigo-700 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  {authBusy ? "Sending OTP..." : "Send Verification Code"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3">
                {devOtpHint && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Dev Preview OTP: <strong className="font-mono">{devOtpHint}</strong>
                  </div>
                )}
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-mono text-lg tracking-widest"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-lg bg-indigo-700 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  {authBusy ? "Verifying..." : "Verify & Continue"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Owner Private Draft Modal */}
      {draftOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Create Private Listing Draft</h2>
              <button
                type="button"
                onClick={() => setDraftOpen(false)}
                className="text-sm font-semibold text-slate-500"
              >
                Close
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Option C Policy: New listings start as private drafts and are not published until verification &amp; admin approval.
            </p>
            <form onSubmit={handleCreateDraft} className="mt-4 space-y-3">
              <input
                type="text"
                required
                minLength={5}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Property Title (e.g. 2BHK Apartment in Indiranagar)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={draftNeighborhood}
                onChange={(e) => setDraftNeighborhood(e.target.value)}
                placeholder="Locality / Neighborhood"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as typeof draftCategory)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="RESIDENTIAL">Residential</option>
                  <option value="COMMERCIAL">Commercial</option>
                  <option value="INDUSTRIAL">Industrial</option>
                  <option value="LAND">Land</option>
                </select>
                <select
                  value={draftPurpose}
                  onChange={(e) => setDraftPurpose(e.target.value as typeof draftPurpose)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="RENT">Rent</option>
                  <option value="SALE">Sale</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  placeholder="Price (INR)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  value={draftArea}
                  onChange={(e) => setDraftArea(e.target.value)}
                  placeholder="Area (sq.ft)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-700 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                Save Private Draft
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
