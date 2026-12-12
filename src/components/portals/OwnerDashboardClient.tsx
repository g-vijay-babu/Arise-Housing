"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  PlusCircle,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PortalShell } from "@/components/ui/PortalShell";
import { formatInr, getStatusBadgeStyle } from "@/lib/format/india";
import { DEMO_SELLER_EXTRA } from "@/modules/demo/frontend-demo-data";
import {
  getCategoryMeta,
  getPropertyTypeLabel,
  INDIA_PROPERTY_CATEGORIES,
} from "@/modules/listings/categories";
import type {
  CountryConfig,
  MediaType,
  PropertyCategory,
  PropertyListingRecord,
  PublicUser,
  SignedPropertyMediaItem,
} from "@/types/domain";

export interface OwnerListingWithMedia extends PropertyListingRecord {
  mediaCount: number;
  media: SignedPropertyMediaItem[];
}

export default function OwnerDashboardClient({
  initialCountries,
  initialUser,
  initialListings,
  initialCreateOpen = false,
}: {
  initialCountries: CountryConfig[];
  initialUser: PublicUser | null;
  initialListings: OwnerListingWithMedia[];
  initialCreateOpen?: boolean;
}) {
  const activeCountry = initialCountries[0];
  const cities = activeCountry?.cities ?? [];

  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [listings, setListings] = useState<OwnerListingWithMedia[]>(initialListings);
  const [banner, setBanner] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [agentEmail, setAgentEmail] = useState("");

  // Inline OTP Auth state when signed out
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [authChannel, setAuthChannel] = useState<"gmail" | "phone">("gmail");
  const [authFullName, setAuthFullName] = useState("");
  const [authIdentifier, setAuthIdentifier] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  // Create Listing Form state
  const [showCreate, setShowCreate] = useState(initialCreateOpen);
  const [category, setCategory] = useState<PropertyCategory>("RESIDENTIAL");
  const [propertyTypeCode, setPropertyTypeCode] = useState(
    getCategoryMeta("RESIDENTIAL").defaultPropertyTypeCode
  );
  const [listingType, setListingType] = useState<"RENT" | "SALE">("SALE");
  const [cityId, setCityId] = useState(cities[0]?.id ?? "in-bengaluru");
  const [neighborhood, setNeighborhood] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [areaSqft, setAreaSqft] = useState("");
  const [bedrooms, setBedrooms] = useState("2");
  const [bathrooms, setBathrooms] = useState("2");
  const [furnished, setFurnished] = useState("Semi-Furnished");
  const [highlightsText, setHighlightsText] = useState("");
  const [amenitiesText, setAmenitiesText] = useState("24x7 Security, Power Backup, Covered Parking");

  // Category-specific details
  const [bhkConfig, setBhkConfig] = useState("2 BHK");
  const [facing, setFacing] = useState("East");
  const [reraId, setReraId] = useState("");
  const [workstations, setWorkstations] = useState("24");
  const [cabins, setCabins] = useState("2");
  const [fireNoc, setFireNoc] = useState(true);
  const [occupancyCert, setOccupancyCert] = useState(true);
  const [clearHeightFt, setClearHeightFt] = useState("32");
  const [powerLoadKw, setPowerLoadKw] = useState("150");
  const [loadingDocks, setLoadingDocks] = useState("2");
  const [craneProvision, setCraneProvision] = useState(false);
  const [landAreaUnit, setLandAreaUnit] = useState<"SQFT" | "SQYD" | "ACRES" | "HECTARES" | "GUNTHA" | "CENT">("SQFT");
  const [dimensionsFt, setDimensionsFt] = useState("40 x 60");
  const [roadWidthFt, setRoadWidthFt] = useState("40");
  const [landUseZone, setLandUseZone] = useState<
    "RESIDENTIAL_ZONE" | "COMMERCIAL_ZONE" | "INDUSTRIAL_ZONE" | "AGRICULTURAL" | "MIXED_USE"
  >("RESIDENTIAL_ZONE");
  const [conversionStatus, setConversionStatus] = useState<
    "NA_CONVERTED" | "AGRICULTURAL" | "IN_PROCESS" | "FREEHOLD_URBAN"
  >("NA_CONVERTED");
  const [cornerPlot, setCornerPlot] = useState(false);

  // Media upload per listing
  const [uploadMediaType, setUploadMediaType] = useState<Record<string, MediaType>>({});
  const [uploadCaption, setUploadCaption] = useState<Record<string, string>>({});

  async function refreshOwnerPortfolio() {
    const res = await fetch("/api/owner/listings");
    if (res.ok) {
      const data = await res.json();
      setListings(data.listings ?? []);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: authChannel,
          identifier: authIdentifier,
          userType: "OWNER",
          mode: authMode,
          fullName: authMode === "signup" ? authFullName : undefined,
          countryCode: activeCountry?.code ?? "IN",
          cityId: cities[0]?.id ?? "in-bengaluru",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error || "Could not send OTP." });
        return;
      }
      setChallengeId(data.challengeId);
      setDevOtpHint(data.devOtpPreview ?? null);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId) return;
    setBanner(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error || "Invalid OTP code." });
        return;
      }
      setUser(data.user);
      setChallengeId(null);
      setOtpCode("");
      setDevOtpHint(null);
      await refreshOwnerPortfolio();
    } finally {
      setBusy(false);
    }
  }

  async function handleSwitchToOwner() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeUserType: "OWNER" }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setUser(data.user);
        setBanner({ tone: "info", text: "Switched to Property Owner mode." });
        await refreshOwnerPortfolio();
      } else {
        setBanner({ tone: "error", text: data.error || "Could not switch role." });
      }
    } finally {
      setBusy(false);
    }
  }

  function handleCategoryChange(nextCategory: PropertyCategory) {
    setCategory(nextCategory);
    const meta = getCategoryMeta(nextCategory);
    setPropertyTypeCode(meta.defaultPropertyTypeCode);
    const defaultFurnished: Record<PropertyCategory, string> = {
      RESIDENTIAL: "Semi-Furnished",
      COMMERCIAL: "Warm Shell",
      INDUSTRIAL: "PEB Industrial Shell",
      LAND: "Freehold Plot",
    };
    setFurnished(defaultFurnished[nextCategory]);
  }

  async function handleCreateListing(submitForVerification: boolean) {
    setBanner(null);
    setBusy(true);
    try {
      const highlights = highlightsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const amenities = amenitiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload: Record<string, unknown> = {
        countryCode: activeCountry?.code ?? "IN",
        cityId,
        neighborhood,
        category,
        propertyTypeCode,
        listingType,
        title,
        description,
        highlights,
        amenities: amenities.length ? amenities : ["Ownership Evidence Pending"],
        price: Number(price),
        areaSqft: Number(areaSqft),
        furnished,
        submitForVerification,
      };

      if (category === "RESIDENTIAL") {
        payload.bedrooms = Number(bedrooms);
        payload.bathrooms = Number(bathrooms);
        payload.residentialDetails = {
          bhkConfig,
          balconies: 1,
          floorNumber: 2,
          totalFloors: 6,
          facing,
          parkingSlots: 1,
          ageOfProperty: "1-2 Years",
          preferredTenants: "Family / Working Professionals",
          reraId,
        };
      } else if (category === "COMMERCIAL") {
        payload.bathrooms = Number(bathrooms);
        payload.commercialDetails = {
          carpetAreaSqft: Number(areaSqft) || null,
          superBuiltupSqft: Number(areaSqft) || null,
          workstations: Number(workstations) || 0,
          cabins: Number(cabins) || 0,
          meetingRooms: 1,
          washrooms: Number(bathrooms) || 2,
          pantryAvailable: true,
          powerBackupKva: 100,
          floorNumber: 3,
          totalFloors: 10,
          fireNoc,
          occupancyCertificate: occupancyCert,
          lockInMonths: 12,
          leaseTermYears: 3,
        };
      } else if (category === "INDUSTRIAL") {
        payload.bathrooms = 2;
        payload.industrialDetails = {
          plotAreaSqft: Number(areaSqft) || null,
          builtupAreaSqft: Number(areaSqft) || null,
          clearHeightFt: Number(clearHeightFt) || null,
          powerLoadKw: Number(powerLoadKw) || null,
          loadingDocks: Number(loadingDocks) || 0,
          floorLoadKgSqm: 5000,
          craneProvision,
          effluentTreatmentPlant: false,
          pollutionBoardNoc: true,
          roadWidthFt: 60,
          zoningClassification: "Industrial Zone",
        };
      } else if (category === "LAND") {
        payload.landDetails = {
          plotAreaSqft: Number(areaSqft) || 1200,
          areaUnit: landAreaUnit,
          dimensionsFt,
          roadWidthFt: Number(roadWidthFt) || null,
          openSides: cornerPlot ? 2 : 1,
          boundaryWall: true,
          landUseZone,
          conversionStatus,
          fsiFar: 1.75,
          cornerPlot,
          waterConnection: true,
          electricityConnection: true,
        };
      }

      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error || "Could not create listing." });
        return;
      }

      setTitle("");
      setNeighborhood("");
      setDescription("");
      setPrice("");
      setAreaSqft("");
      setHighlightsText("");
      setShowCreate(false);
      setBanner({
        tone: "info",
        text: data.privacyNotice || "Listing saved privately under Option C policy.",
      });
      await refreshOwnerPortfolio();
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusAction(
    listingId: string,
    statusAction: "SUBMIT_FOR_VERIFICATION" | "SAVE_DRAFT" | "WITHDRAW"
  ) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusAction }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error || "Could not update listing status." });
        return;
      }
      setBanner({
        tone: "info",
        text: `Listing updated to ${data.listing.status.replaceAll("_", " ")}.`,
      });
      await refreshOwnerPortfolio();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDraft(listingId: string) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/listings/${listingId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error || "Could not delete listing." });
        return;
      }
      setBanner({ tone: "info", text: "Private draft deleted." });
      await refreshOwnerPortfolio();
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadMedia(listingId: string, file: File) {
    setBusy(true);
    setBanner(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mediaType", uploadMediaType[listingId] ?? "IMAGE");
      form.append("caption", uploadCaption[listingId] ?? "");
      const res = await fetch(`/api/listings/${listingId}/media`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error || "Media upload failed." });
        return;
      }
      setUploadCaption((prev) => ({ ...prev, [listingId]: "" }));
      setBanner({
        tone: "info",
        text: "Private media uploaded and signed URL generated under Option C.",
      });
      await refreshOwnerPortfolio();
    } finally {
      setBusy(false);
    }
  }

  async function handleSetCover(listingId: string, mediaId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/listings/${listingId}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId }),
      });
      if (res.ok) {
        await refreshOwnerPortfolio();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMedia(listingId: string, mediaId: string) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/listings/${listingId}/media?mediaId=${encodeURIComponent(mediaId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await refreshOwnerPortfolio();
      }
    } finally {
      setBusy(false);
    }
  }

  const summary = {
    total: listings.length,
    drafts: listings.filter((l) => l.status === "DRAFT").length,
    pending: listings.filter((l) =>
      [
        "SUBMITTED",
        "AUTOMATED_CHECKS_PENDING",
        "VERIFICATION_PENDING",
        "ADMIN_APPROVAL_PENDING",
        "LEGAL_REVIEW_REQUIRED",
      ].includes(l.status)
    ).length,
    actionRequired: listings.filter((l) => l.status === "ADDITIONAL_DOCUMENTS_REQUIRED").length,
    published: listings.filter((l) => l.status === "PUBLISHED").length,
  };

  const categoryMeta = getCategoryMeta(category);

  const tabs = [
    { id: "overview", label: "Seller Dashboard & Listings", badge: listings.length },
    { id: "verification", label: "Verification Progress" },
    { id: "documents", label: "Ownership Documents", badge: DEMO_SELLER_EXTRA.documents.length },
    { id: "enquiries", label: "Enquiries & Messages", badge: DEMO_SELLER_EXTRA.enquiries.length },
    { id: "visits", label: "Visit Management", badge: DEMO_SELLER_EXTRA.visits.length },
    { id: "offers", label: "Offers & Transactions", badge: DEMO_SELLER_EXTRA.offers.length },
    { id: "agents", label: "Agent Authorisation", badge: DEMO_SELLER_EXTRA.authorisations.length },
    { id: "subscription", label: "Subscriptions & Boosts" },
  ];

  return (
    <PortalShell
      portalTitle="Seller / Owner Portal"
      portalSubtitle="ARISE GLOBAL PROPERTIES · Option C Private Drafts & Owner Operations"
      roleBadge="OWNER / LANDLORD"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      headerRight={
        user ? (
          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-medium text-slate-600 sm:inline">
              {user.fullName} ({user.activeUserType === "OWNER" ? "Owner" : "Buyer"})
            </span>
            {user.activeUserType === "OWNER" && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("overview");
                  setShowCreate((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                <PlusCircle className="h-4 w-4" />
                {showCreate ? "Hide Form" : "Post Property"}
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {activeTab === "overview" && (
        <div className="space-y-6">
        {banner && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 text-sm font-medium ${
              banner.tone === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-indigo-200 bg-indigo-50 text-indigo-900"
            }`}
          >
            {banner.text}
          </div>
        )}

        {!user ? (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-bold text-slate-900">Sign In as Property Owner</h1>
            <p className="mt-1 text-xs text-slate-600">
              Verify your India email or phone via OTP to manage drafts, upload private media, and submit listings for approval.
            </p>

            <div className="mt-4 flex gap-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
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

            {!challengeId ? (
              <form onSubmit={handleRequestOtp} className="mt-4 space-y-3">
                {authMode === "signup" && (
                  <input
                    type="text"
                    required
                    value={authFullName}
                    onChange={(e) => setAuthFullName(e.target.value)}
                    placeholder="Owner / Representative Full Name"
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
                  placeholder={authChannel === "gmail" ? "owner@gmail.com" : "+91 9876543210"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-indigo-700 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  {busy ? "Sending OTP..." : "Send OTP"}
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
                  disabled={busy}
                  className="w-full rounded-lg bg-indigo-700 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  {busy ? "Verifying..." : "Verify & Open Dashboard"}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {user.activeUserType !== "OWNER" && !user.roles.includes("OWNER") && (
              <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="text-sm font-bold text-amber-950">Buyer / Tenant Mode Active</div>
                  <p className="text-xs text-amber-900">
                    Switch to Property Owner mode to post new listings and upload verification media.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchToOwner}
                  disabled={busy}
                  className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  Switch to Owner Mode
                </button>
              </div>
            )}

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {[
                { label: "Total Listings", value: summary.total, tone: "text-slate-900" },
                { label: "Private Drafts", value: summary.drafts, tone: "text-indigo-700" },
                { label: "Pending Review", value: summary.pending, tone: "text-amber-700" },
                { label: "Action Required", value: summary.actionRequired, tone: "text-orange-700" },
                { label: "Published Live", value: summary.published, tone: "text-emerald-700" },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                  <div className={`mt-1 text-2xl font-bold ${kpi.tone}`}>{kpi.value}</div>
                </div>
              ))}
            </div>

            {/* Post Property Form */}
            {showCreate && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Post New India Property</h2>
                    <p className="text-xs text-slate-500">
                      Option C Gate: New properties are created strictly as private Drafts or Verification Pending until Admin approval.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
                    <Lock className="h-3.5 w-3.5" /> Never Auto-Published
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {INDIA_PROPERTY_CATEGORIES.map((cat) => (
                    <button
                      key={cat.category}
                      type="button"
                      onClick={() => handleCategoryChange(cat.category)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                        category === cat.category
                          ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <div>{cat.label}</div>
                    </button>
                  ))}
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Property Type</label>
                    <select
                      value={propertyTypeCode}
                      onChange={(e) => setPropertyTypeCode(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {categoryMeta.propertyTypes.map((pt) => (
                        <option key={pt.code} value={pt.code}>
                          {pt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Purpose</label>
                    <select
                      value={listingType}
                      onChange={(e) => setListingType(e.target.value as "RENT" | "SALE")}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="SALE">For Sale</option>
                      <option value="RENT">For Rent / Lease</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Indian City</label>
                    <select
                      value={cityId}
                      onChange={(e) => setCityId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.regionLabel})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">Listing Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Sunlit 3 BHK Corner Apartment near Metro"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Neighborhood / Locality</label>
                    <input
                      type="text"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="e.g., Indiranagar"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Price (INR {listingType === "RENT" ? "per month" : "total"})
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder={listingType === "RENT" ? "45000" : "12500000"}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Area (sq.ft.)</label>
                    <input
                      type="number"
                      min={100}
                      value={areaSqft}
                      onChange={(e) => setAreaSqft(e.target.value)}
                      placeholder="1650"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Furnishing / Spec</label>
                    <input
                      type="text"
                      value={furnished}
                      onChange={(e) => setFurnished(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Category-Specific Subfields */}
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {categoryMeta.label} Specifications
                  </div>

                  {category === "RESIDENTIAL" && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">BHK Config</label>
                        <input
                          type="text"
                          value={bhkConfig}
                          onChange={(e) => setBhkConfig(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Bedrooms</label>
                        <input
                          type="number"
                          min={0}
                          value={bedrooms}
                          onChange={(e) => setBedrooms(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Bathrooms</label>
                        <input
                          type="number"
                          min={0}
                          value={bathrooms}
                          onChange={(e) => setBathrooms(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Facing</label>
                        <input
                          type="text"
                          value={facing}
                          onChange={(e) => setFacing(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">RERA ID (Optional)</label>
                        <input
                          type="text"
                          value={reraId}
                          onChange={(e) => setReraId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {category === "COMMERCIAL" && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Workstations</label>
                        <input
                          type="number"
                          value={workstations}
                          onChange={(e) => setWorkstations(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Cabins</label>
                        <input
                          type="number"
                          value={cabins}
                          onChange={(e) => setCabins(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Washrooms</label>
                        <input
                          type="number"
                          value={bathrooms}
                          onChange={(e) => setBathrooms(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700">
                        <input type="checkbox" checked={fireNoc} onChange={(e) => setFireNoc(e.target.checked)} />
                        Fire NOC Approved
                      </label>
                      <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={occupancyCert}
                          onChange={(e) => setOccupancyCert(e.target.checked)}
                        />
                        Occupancy Certificate
                      </label>
                    </div>
                  )}

                  {category === "INDUSTRIAL" && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Clear Height (ft)</label>
                        <input
                          type="number"
                          value={clearHeightFt}
                          onChange={(e) => setClearHeightFt(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Power Load (kW)</label>
                        <input
                          type="number"
                          value={powerLoadKw}
                          onChange={(e) => setPowerLoadKw(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Loading Docks</label>
                        <input
                          type="number"
                          value={loadingDocks}
                          onChange={(e) => setLoadingDocks(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={craneProvision}
                          onChange={(e) => setCraneProvision(e.target.checked)}
                        />
                        Crane Provision Ready
                      </label>
                    </div>
                  )}

                  {category === "LAND" && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Unit</label>
                        <select
                          value={landAreaUnit}
                          onChange={(e) => setLandAreaUnit(e.target.value as typeof landAreaUnit)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="SQFT">Sq.Ft</option>
                          <option value="SQYD">Sq.Yd</option>
                          <option value="ACRES">Acres</option>
                          <option value="HECTARES">Hectares</option>
                          <option value="GUNTHA">Guntha</option>
                          <option value="CENT">Cent</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Dimensions</label>
                        <input
                          type="text"
                          value={dimensionsFt}
                          onChange={(e) => setDimensionsFt(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Road Width (ft)</label>
                        <input
                          type="number"
                          value={roadWidthFt}
                          onChange={(e) => setRoadWidthFt(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Zone</label>
                        <select
                          value={landUseZone}
                          onChange={(e) => setLandUseZone(e.target.value as typeof landUseZone)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="RESIDENTIAL_ZONE">Residential</option>
                          <option value="COMMERCIAL_ZONE">Commercial</option>
                          <option value="INDUSTRIAL_ZONE">Industrial</option>
                          <option value="MIXED_USE">Mixed Use</option>
                          <option value="AGRICULTURAL">Agricultural</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">Conversion</label>
                        <select
                          value={conversionStatus}
                          onChange={(e) => setConversionStatus(e.target.value as typeof conversionStatus)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="NA_CONVERTED">NA Converted</option>
                          <option value="FREEHOLD_URBAN">Freehold Urban</option>
                          <option value="IN_PROCESS">In Process</option>
                          <option value="AGRICULTURAL">Agricultural</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={cornerPlot}
                          onChange={(e) => setCornerPlot(e.target.checked)}
                        />
                        Corner Plot
                      </label>
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Description</label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Property highlights, connectivity, and ownership notes..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Highlights (comma-separated)</label>
                      <input
                        type="text"
                        value={highlightsText}
                        onChange={(e) => setHighlightsText(e.target.value)}
                        placeholder="Metro 400m, Vastu Compliant"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Amenities (comma-separated)</label>
                      <input
                        type="text"
                        value={amenitiesText}
                        onChange={(e) => setAmenitiesText(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateListing(false)}
                    className="rounded-lg border border-indigo-600 bg-white px-4 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                  >
                    Save Private Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateListing(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Submit for Verification
                  </button>
                </div>
              </section>
            )}

            {/* Owner Portfolio List */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">My Properties ({listings.length})</h2>
                {user.activeUserType === "OWNER" && !showCreate && (
                  <button
                    type="button"
                    onClick={() => setShowCreate(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    <PlusCircle className="h-3.5 w-3.5" /> New Listing
                  </button>
                )}
              </div>

              {listings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <p className="text-sm font-semibold text-slate-700">No properties created yet.</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click &ldquo;Post Property&rdquo; to create a private draft across Residential, Commercial, Industrial, or Land.
                  </p>
                </div>
              ) : (
                listings.map((item) => {
                  const statusBadge = getStatusBadgeStyle(item.status);
                  const isEditable =
                    item.status === "DRAFT" ||
                    item.status === "VERIFICATION_PENDING" ||
                    item.status === "ADDITIONAL_DOCUMENTS_REQUIRED";
                  const canDelete = item.status === "DRAFT" || item.status === "WITHDRAWN";

                  return (
                    <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-500">{item.referenceNo}</span>
                            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.className}`}>
                              {statusBadge.label}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {getPropertyTypeLabel(item.category, item.propertyTypeCode)}
                            </span>
                          </div>
                          <h3 className="mt-2 text-lg font-bold text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-600">
                            {item.neighborhood}, {item.cityName} · {item.areaSqft.toLocaleString("en-IN")} sq.ft ·{" "}
                            <strong className="text-slate-900">
                              {formatInr(item.price)}
                              {item.priceSuffix}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/listings/${item.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </Link>

                          {(item.status === "DRAFT" || item.status === "ADDITIONAL_DOCUMENTS_REQUIRED") && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusAction(item.id, "SUBMIT_FOR_VERIFICATION")}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                            >
                              <Send className="h-3.5 w-3.5" /> Submit for Review
                            </button>
                          )}

                          {item.status === "VERIFICATION_PENDING" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusAction(item.id, "SAVE_DRAFT")}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Move to Draft
                            </button>
                          )}

                          {isEditable && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusAction(item.id, "WITHDRAW")}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              Withdraw
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteDraft(item.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 3-Tier Verification Badges */}
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                            item.identityVerified ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" /> Identity {item.identityVerified ? "Verified" : "Pending"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                            item.documentAuthenticityChecked
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" /> Docs {item.documentAuthenticityChecked ? "Checked" : "Pending"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                            item.ownershipAuthorityVerified
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <Lock className="h-3 w-3" /> Authority {item.ownershipAuthorityVerified ? "Verified" : "Pending"}
                        </span>
                      </div>

                      {/* Private Media Governance Section */}
                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-slate-800">
                            Private Media &amp; Floor Plans ({item.media.length}/12)
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={uploadMediaType[item.id] ?? "IMAGE"}
                              onChange={(e) =>
                                setUploadMediaType((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value as MediaType,
                                }))
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="IMAGE">Photo (JPEG/PNG/WEBP)</option>
                              <option value="FLOOR_PLAN">Floor Plan (Image/PDF)</option>
                              <option value="DOCUMENT_PREVIEW">Document Preview (PDF/Img)</option>
                            </select>
                            <input
                              type="text"
                              value={uploadCaption[item.id] ?? ""}
                              onChange={(e) =>
                                setUploadCaption((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              placeholder="Caption (optional)"
                              className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                            />
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                              <Upload className="h-3.5 w-3.5" /> Upload File
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleUploadMedia(item.id, f);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        {item.media.length > 0 && (
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {item.media.map((m) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  {m.mimeType === "application/pdf" ? (
                                    <FileText className="h-5 w-5 shrink-0 text-indigo-700" />
                                  ) : (
                                    <ImageIcon className="h-5 w-5 shrink-0 text-emerald-700" />
                                  )}
                                  <div className="min-w-0">
                                    <a
                                      href={m.signedUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="block truncate font-semibold text-indigo-700 hover:underline"
                                    >
                                      {m.caption || m.fileName}
                                    </a>
                                    <div className="text-[11px] text-slate-500">
                                      {m.mediaType} · {m.visibility === "PUBLIC_LISTING" ? "Public" : "Private Draft"}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  {m.isCover ? (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                      <Star className="h-3 w-3" /> Cover
                                    </span>
                                  ) : (
                                    m.mediaType === "IMAGE" && (
                                      <button
                                        type="button"
                                        onClick={() => handleSetCover(item.id, m.id)}
                                        className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                                      >
                                        Set Cover
                                      </button>
                                    )
                                  )}
                                  <button
                                    type="button"
                                    aria-label="Remove media"
                                    onClick={() => handleDeleteMedia(item.id, m.id)}
                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </div>
        )}
        </div>
      )}

      {activeTab !== "overview" && (
        <div className="space-y-6">
          <DemoBanner actionNotice={demoNotice} />

          {activeTab === "verification" && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Property Verification Progress (3-Tier Option C)</h2>
              <p className="text-xs text-slate-600">
                Each listing requires Identity Verification, Document Authenticity Check, and Ownership Authority Verification before publication.
              </p>
              {listings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No live owner listings yet — create a draft in &ldquo;Seller Dashboard &amp; Listings&rdquo; to track live progress.
                </div>
              ) : (
                listings.map((l) => (
                  <div key={l.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="font-bold text-slate-900">{l.title} ({l.referenceNo})</div>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="rounded-lg bg-slate-50 p-2.5">1. Identity: {l.identityVerified ? "Verified" : "Pending"}</div>
                      <div className="rounded-lg bg-slate-50 p-2.5">2. Docs: {l.documentAuthenticityChecked ? "Checked" : "Pending"}</div>
                      <div className="rounded-lg bg-slate-50 p-2.5">3. Authority: {l.ownershipAuthorityVerified ? "Verified" : "Pending"}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "documents" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Ownership Documents Vault (Demo)</h2>
              {DEMO_SELLER_EXTRA.documents.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{d.name}</div>
                    <div className="text-slate-500">{d.category}</div>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-800">{d.status}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "enquiries" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Buyer Enquiries &amp; Messages (Demo)</h2>
              {DEMO_SELLER_EXTRA.enquiries.map((e) => (
                <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{e.buyerName} · {e.listingRef}</div>
                    <div className="text-slate-600">{e.message}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoNotice(`DEMO PREVIEW: Reply opened for ${e.buyerName}. No real message was sent.`)}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-800"
                  >
                    Reply (Demo)
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "visits" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Visit Management (Demo)</h2>
              {DEMO_SELLER_EXTRA.visits.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{v.visitor} · {v.listingRef}</div>
                    <div className="text-slate-600">{v.date} at {v.slot} ({v.mode})</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoNotice(`DEMO PREVIEW: Visit status toggled for ${v.visitor}.`)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                  >
                    Confirm Slot (Demo)
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "offers" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Incoming Offers &amp; Transactions (Demo)</h2>
              {DEMO_SELLER_EXTRA.offers.map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{o.buyerName} · {o.listingRef}</div>
                    <div className="text-slate-600">Offer: {formatInr(o.amountInr)} · Status: {o.status}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoNotice(`DEMO PREVIEW: Counter-offer dialog simulated for ${o.listingRef}. No legal commitment created.`)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700"
                  >
                    Respond (Demo)
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "agents" && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Agent / Representative Authorisation (Demo)</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  value={agentEmail}
                  onChange={(e) => setAgentEmail(e.target.value)}
                  placeholder="agent@example.in"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDemoNotice(
                      `DEMO PREVIEW: Scoped authorisation invite simulated for "${agentEmail || "representative"}". No real access granted.`
                    )
                  }
                  className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Grant Scoped Access (Demo)
                </button>
              </div>
              {DEMO_SELLER_EXTRA.authorisations.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="font-bold text-slate-900">{a.repName} ({a.repEmail})</div>
                  <div className="mt-1 text-slate-600">
                    Listing: {a.listingRef} · Scopes: {a.scopes.join(", ")} · Expires: {a.expiresAt}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "subscription" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Subscription &amp; Promotion Management (Demo)</h2>
              {DEMO_SELLER_EXTRA.subscriptions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{s.plan}</div>
                    <div className="text-slate-600">
                      Status: {s.status} · Featured Boosts Left: {s.featuredBoostsLeft} · Renews: {s.renewsAt}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDemoNotice("DEMO PREVIEW: Plan upgrade / listing boost simulated. No real payment or billing occurred.")
                    }
                    className="rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white"
                  >
                    Simulate Boost (Demo)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </PortalShell>
  );
}
