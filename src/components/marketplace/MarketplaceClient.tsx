"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Factory,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { ListingCardSpecChips } from "@/components/marketplace/PropertyCategorySpecs";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteNavbar } from "@/components/ui/SiteNavbar";
import { formatInr, formatInrCompact } from "@/lib/format/india";
import { getCategoryMeta, getPropertyTypeLabel, INDIA_PROPERTY_CATEGORIES } from "@/modules/listings/categories";
import type { CountryConfig, PropertyCategory, PropertyListingRecord, PublicUser } from "@/types/domain";

type CategoryFilter = "ALL" | PropertyCategory;

export default function MarketplaceClient({
  initialCountries,
  initialListings,
  initialCoverUrls = {},
  initialCityId = "",
  initialListingType = "ALL",
  initialCategory = "ALL",
  initialQuery = "",
  pageTitle = "Trusted Real Estate Across India.",
  pageSubtitle = "Explore verified Residential, Commercial, Industrial, and Land listings with category-specific specs, private media governance, and 3-tier verification indicators.",
  activePath = "/",
}: {
  initialCountries: CountryConfig[];
  initialListings: PropertyListingRecord[];
  initialCoverUrls?: Record<string, string | null>;
  initialCityId?: string;
  initialListingType?: "ALL" | "RENT" | "SALE";
  initialCategory?: CategoryFilter;
  initialQuery?: string;
  pageTitle?: string;
  pageSubtitle?: string;
  activePath?: string;
}) {
  const activeCountry = initialCountries[0];
  const cities = activeCountry?.cities ?? [];

  const [selectedCityId, setSelectedCityId] = useState<string>(initialCityId);
  const [listingType, setListingType] = useState<"ALL" | "RENT" | "SALE">(initialListingType);
  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [propertyTypeCode, setPropertyTypeCode] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [minArea, setMinArea] = useState<string>("");
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc" | "area_desc">("newest");

  // Category-specific filters
  const [minBedrooms, setMinBedrooms] = useState<string>("");
  const [furnishedFilter, setFurnishedFilter] = useState<string>("ALL");
  const [fireNocOnly, setFireNocOnly] = useState(false);
  const [minWorkstations, setMinWorkstations] = useState<string>("");
  const [minClearHeightFt, setMinClearHeightFt] = useState<string>("");
  const [minPowerLoadKw, setMinPowerLoadKw] = useState<string>("");
  const [craneOnly, setCraneOnly] = useState(false);
  const [landUseZone, setLandUseZone] = useState<string>("ALL");
  const [conversionStatus, setConversionStatus] = useState<string>("ALL");
  const [cornerPlotOnly, setCornerPlotOnly] = useState(false);

  const [listings, setListings] = useState<PropertyListingRecord[]>(initialListings);
  const [coverUrls] = useState<Record<string, string | null>>(initialCoverUrls);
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
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) setUser(data.user);
      })
      .catch(() => null);
  }, []);

  async function refreshListings(overrides?: Partial<{
    cityId: string;
    listingType: "ALL" | "RENT" | "SALE";
    category: CategoryFilter;
    propertyTypeCode: string;
    q: string;
    maxPrice: string;
    minArea: string;
    sort: "newest" | "price_asc" | "price_desc" | "area_desc";
    bedrooms: string;
    furnished: string;
    fireNoc: boolean;
    minWorkstations: string;
    minClearHeightFt: string;
    minPowerLoadKw: string;
    craneProvision: boolean;
    landUseZone: string;
    conversionStatus: string;
    cornerPlot: boolean;
  }>) {
    setLoadingListings(true);
    try {
      const nextCity = overrides?.cityId ?? selectedCityId;
      const nextType = overrides?.listingType ?? listingType;
      const nextCat = overrides?.category ?? category;
      const nextPropType = overrides?.propertyTypeCode ?? propertyTypeCode;
      const nextQ = overrides?.q ?? searchQuery;
      const nextMaxPrice = overrides?.maxPrice ?? maxPrice;
      const nextMinArea = overrides?.minArea ?? minArea;
      const nextSort = overrides?.sort ?? sortBy;
      const nextBedrooms = overrides?.bedrooms ?? minBedrooms;
      const nextFurnished = overrides?.furnished ?? furnishedFilter;
      const nextFireNoc = overrides?.fireNoc ?? fireNocOnly;
      const nextWorkstations = overrides?.minWorkstations ?? minWorkstations;
      const nextClearHeight = overrides?.minClearHeightFt ?? minClearHeightFt;
      const nextPower = overrides?.minPowerLoadKw ?? minPowerLoadKw;
      const nextCrane = overrides?.craneProvision ?? craneOnly;
      const nextLandZone = overrides?.landUseZone ?? landUseZone;
      const nextConversion = overrides?.conversionStatus ?? conversionStatus;
      const nextCorner = overrides?.cornerPlot ?? cornerPlotOnly;

      const params = new URLSearchParams({
        countryCode: "IN",
        listingType: nextType,
        category: nextCat,
        sort: nextSort,
      });
      if (nextCity) params.set("cityId", nextCity);
      if (nextPropType && nextPropType !== "ALL") params.set("propertyTypeCode", nextPropType);
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextMaxPrice) params.set("maxPrice", nextMaxPrice);
      if (nextMinArea) params.set("minArea", nextMinArea);

      if (nextCat === "RESIDENTIAL" || nextCat === "ALL") {
        if (nextBedrooms) params.set("bedrooms", nextBedrooms);
        if (nextFurnished && nextFurnished !== "ALL") params.set("furnished", nextFurnished);
      }
      if (nextCat === "COMMERCIAL") {
        if (nextFireNoc) params.set("fireNoc", "true");
        if (nextWorkstations) params.set("minWorkstations", nextWorkstations);
      }
      if (nextCat === "INDUSTRIAL") {
        if (nextClearHeight) params.set("minClearHeightFt", nextClearHeight);
        if (nextPower) params.set("minPowerLoadKw", nextPower);
        if (nextCrane) params.set("craneProvision", "true");
      }
      if (nextCat === "LAND") {
        if (nextLandZone && nextLandZone !== "ALL") params.set("landUseZone", nextLandZone);
        if (nextConversion && nextConversion !== "ALL") params.set("conversionStatus", nextConversion);
        if (nextCorner) params.set("cornerPlot", "true");
      }

      const res = await fetch(`/api/listings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setListings(data.listings ?? []);
      }
    } finally {
      setLoadingListings(false);
    }
  }

  function handleSelectCategory(nextCat: CategoryFilter) {
    setCategory(nextCat);
    setPropertyTypeCode("ALL");
    refreshListings({ category: nextCat, propertyTypeCode: "ALL" });
  }

  function handleResetFilters() {
    setSelectedCityId("");
    setListingType("ALL");
    setCategory("ALL");
    setPropertyTypeCode("ALL");
    setSearchQuery("");
    setMaxPrice("");
    setMinArea("");
    setSortBy("newest");
    setMinBedrooms("");
    setFurnishedFilter("ALL");
    setFireNocOnly(false);
    setMinWorkstations("");
    setMinClearHeightFt("");
    setMinPowerLoadKw("");
    setCraneOnly(false);
    setLandUseZone("ALL");
    setConversionStatus("ALL");
    setCornerPlotOnly(false);
    refreshListings({
      cityId: "",
      listingType: "ALL",
      category: "ALL",
      propertyTypeCode: "ALL",
      q: "",
      maxPrice: "",
      minArea: "",
      sort: "newest",
      bedrooms: "",
      furnished: "ALL",
      fireNoc: false,
      minWorkstations: "",
      minClearHeightFt: "",
      minPowerLoadKw: "",
      craneProvision: false,
      landUseZone: "ALL",
      conversionStatus: "ALL",
      cornerPlot: false,
    });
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
            await refreshListings({ cityId: data.region.cityId });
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
          cityId: selectedCityId || cities[0]?.id || "in-bengaluru",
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

  const activeCategoryMeta = category !== "ALL" ? getCategoryMeta(category) : null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNavbar activePath={activePath} />

      {/* Quick Account & Portal Context Strip */}
      <div className="border-b border-slate-200 bg-slate-50/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
              🇮🇳 India Launch Active
            </span>
            <span className="hidden sm:inline">Option C Verified Listings · ₹ INR</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/buyer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Buyer Portal
            </Link>
            <Link
              href="/owner"
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Owner Dashboard
            </Link>

            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleRole}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {user.activeUserType === "OWNER" ? "Owner Mode" : `Buyer (${user.contactCredits} cr)`}
                </button>
                {user.activeUserType === "OWNER" && (
                  <Link
                    href="/owner?create=1"
                    className="hidden items-center gap-1 rounded-lg bg-indigo-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-800 sm:inline-flex"
                  >
                    <PlusCircle className="h-3.5 w-3.5" /> Post Property
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                Quick OTP Login
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Hero & Search Controls */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Option C Verified Publication Gate · India Only at Launch
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
              {pageTitle}
            </h1>
            <p className="mt-3 text-sm text-slate-300 sm:text-base">
              {pageSubtitle}
            </p>
          </div>

          {/* 4 Category Pills */}
          <div className="mt-6 flex flex-wrap gap-2">
            {(
              [
                { id: "ALL", label: "All Categories", icon: Sparkles },
                { id: "RESIDENTIAL", label: "Residential", icon: Home },
                { id: "COMMERCIAL", label: "Commercial", icon: Building2 },
                { id: "INDUSTRIAL", label: "Industrial", icon: Factory },
                { id: "LAND", label: "Land & Plots", icon: MapIcon },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectCategory(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "bg-white text-indigo-950 shadow-md"
                      : "border border-white/20 bg-white/10 text-slate-100 hover:bg-white/20"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Primary Search Box */}
          <div className="mt-4 rounded-2xl border border-white/10 bg-white p-4 text-slate-900 shadow-xl">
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
                      refreshListings({ cityId: next });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-600 focus:outline-none"
                  >
                    <option value="">All India Cities</option>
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
                  Purpose
                </label>
                <select
                  aria-label="Buy or Rent"
                  value={listingType}
                  onChange={(e) => {
                    const next = e.target.value as typeof listingType;
                    setListingType(next);
                    refreshListings({ listingType: next });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">Buy &amp; Rent</option>
                  <option value="RENT">Rent / Lease</option>
                  <option value="SALE">Buy / Sale</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Property Type
                </label>
                <select
                  aria-label="Property type"
                  value={propertyTypeCode}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPropertyTypeCode(next);
                    refreshListings({ propertyTypeCode: next });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">All Types</option>
                  {(activeCategoryMeta
                    ? activeCategoryMeta.propertyTypes
                    : INDIA_PROPERTY_CATEGORIES.flatMap((c) => c.propertyTypes)
                  ).map((pt) => (
                    <option key={`${pt.category}-${pt.code}`} value={pt.code}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Search Locality, Amenities, or Ref No
                </label>
                <div className="mt-1 flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") refreshListings();
                      }}
                      placeholder="Indiranagar, BKC, Chakan MIDC, Devanahalli..."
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

            {/* Category-Specific & Price/Area Filter Bar */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters:
              </span>

              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max Price (₹)"
                className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                value={minArea}
                onChange={(e) => setMinArea(e.target.value)}
                placeholder="Min Area (sq.ft)"
                className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />

              {category === "RESIDENTIAL" && (
                <>
                  <select
                    aria-label="Minimum bedrooms"
                    value={minBedrooms}
                    onChange={(e) => setMinBedrooms(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Any BHK</option>
                    <option value="1">1+ BHK</option>
                    <option value="2">2+ BHK</option>
                    <option value="3">3+ BHK</option>
                    <option value="4">4+ BHK</option>
                  </select>
                  <select
                    aria-label="Furnishing status"
                    value={furnishedFilter}
                    onChange={(e) => setFurnishedFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Any Furnishing</option>
                    <option value="Fully Furnished">Fully Furnished</option>
                    <option value="Semi-Furnished">Semi-Furnished</option>
                    <option value="Unfurnished">Unfurnished</option>
                    <option value="Ready to Move">Ready to Move</option>
                  </select>
                </>
              )}

              {category === "COMMERCIAL" && (
                <>
                  <input
                    type="number"
                    value={minWorkstations}
                    onChange={(e) => setMinWorkstations(e.target.value)}
                    placeholder="Min Seats"
                    className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={fireNocOnly}
                      onChange={(e) => setFireNocOnly(e.target.checked)}
                    />
                    Fire NOC Verified
                  </label>
                </>
              )}

              {category === "INDUSTRIAL" && (
                <>
                  <input
                    type="number"
                    value={minClearHeightFt}
                    onChange={(e) => setMinClearHeightFt(e.target.value)}
                    placeholder="Min Height (ft)"
                    className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={minPowerLoadKw}
                    onChange={(e) => setMinPowerLoadKw(e.target.value)}
                    placeholder="Min Power (kW)"
                    className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={craneOnly}
                      onChange={(e) => setCraneOnly(e.target.checked)}
                    />
                    Crane Provision
                  </label>
                </>
              )}

              {category === "LAND" && (
                <>
                  <select
                    aria-label="Land use zone"
                    value={landUseZone}
                    onChange={(e) => setLandUseZone(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Zones</option>
                    <option value="RESIDENTIAL_ZONE">Residential Zone</option>
                    <option value="COMMERCIAL_ZONE">Commercial Zone</option>
                    <option value="INDUSTRIAL_ZONE">Industrial Zone</option>
                    <option value="MIXED_USE">Mixed Use</option>
                    <option value="AGRICULTURAL">Agricultural</option>
                  </select>
                  <select
                    aria-label="Conversion status"
                    value={conversionStatus}
                    onChange={(e) => setConversionStatus(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Any Conversion</option>
                    <option value="NA_CONVERTED">NA Converted</option>
                    <option value="FREEHOLD_URBAN">Freehold Urban</option>
                    <option value="IN_PROCESS">In Process</option>
                    <option value="AGRICULTURAL">Agricultural</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={cornerPlotOnly}
                      onChange={(e) => setCornerPlotOnly(e.target.checked)}
                    />
                    Corner Plot
                  </label>
                </>
              )}

              <select
                aria-label="Sort listings"
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value as typeof sortBy;
                  setSortBy(next);
                  refreshListings({ sort: next });
                }}
                className="ml-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="area_desc">Area: Largest First</option>
              </select>

              <button
                type="button"
                onClick={() => refreshListings()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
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
              <div key={k} className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-2 text-base font-semibold text-slate-900">No published listings match your filters</h3>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing category filters or switching Indian cities.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => {
              const isSaved = user?.wishlistIds.includes(item.id) ?? false;
              const coverUrl = coverUrls[item.id];
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div>
                    {/* Visual Media Cover or Architectural Gradient Banner */}
                    <div className={`relative h-36 bg-gradient-to-br ${item.accent} p-4 text-white`}>
                      {coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverUrl}
                          alt={item.title}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : null}
                      <div className="relative z-10 flex items-start justify-between">
                        <span className="rounded-md bg-slate-950/60 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm">
                          {item.category} · {item.listingType === "SALE" ? "SALE" : "RENT"}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(item.id)}
                          aria-label="Toggle wishlist"
                          className={`rounded-full p-1.5 backdrop-blur-sm ${
                            isSaved ? "bg-white text-rose-600" : "bg-slate-950/40 text-white hover:bg-slate-950/60"
                          }`}
                        >
                          <Heart className="h-4 w-4" fill={isSaved ? "currentColor" : "none"} />
                        </button>
                      </div>
                      {!coverUrl && (
                        <div className="relative z-10 mt-10 flex items-center justify-between text-xs text-white/90">
                          <span className="font-medium">
                            {getPropertyTypeLabel(item.category, item.propertyTypeCode)}
                          </span>
                          <span className="font-mono text-[11px] opacity-85">{item.referenceNo}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 pb-3">
                      <Link href={`/listings/${item.id}`} className="group block">
                        <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700">
                          {item.title}
                        </h3>
                      </Link>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                        {item.neighborhood}, {item.cityName}
                      </p>

                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-indigo-900">
                          {item.price >= 1_000_000 ? formatInrCompact(item.price) : formatInr(item.price)}
                        </span>
                        {item.priceSuffix && (
                          <span className="text-sm font-medium text-slate-500">{item.priceSuffix}</span>
                        )}
                      </div>

                      <ListingCardSpecChips item={item} />
                    </div>
                  </div>

                  {/* Separate 3-tier verification indicators + Details CTA */}
                  <div className="border-t border-slate-100 px-5 py-3.5">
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
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Owner: {item.ownerName}</span>
                      <Link
                        href={`/listings/${item.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900"
                      >
                        View Details <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter />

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
    </div>
  );
}
