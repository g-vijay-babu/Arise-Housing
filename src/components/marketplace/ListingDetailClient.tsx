"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { formatInr, formatInrCompact, getStatusBadgeStyle } from "@/lib/format/india";
import { getPropertyTypeLabel } from "@/modules/listings/categories";
import type { PropertyListingRecord, PublicUser, SignedPropertyMediaItem } from "@/types/domain";

function SpecItem({ label, value }: { label: string; value: string | number | boolean | null | undefined }) {
  if (value === null || value === undefined || value === "") return null;
  const display = typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{display}</div>
    </div>
  );
}

export default function ListingDetailClient({
  initialListing,
  initialMedia,
  initialUser,
}: {
  initialListing: PropertyListingRecord;
  initialMedia: SignedPropertyMediaItem[];
  initialUser: PublicUser | null;
}) {
  const [listing] = useState<PropertyListingRecord>(initialListing);
  const [media] = useState<SignedPropertyMediaItem[]>(initialMedia);
  const [activeMediaId, setActiveMediaId] = useState<string | null>(
    initialMedia.find((m) => m.isCover)?.id ?? initialMedia[0]?.id ?? null
  );
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [banner, setBanner] = useState<string | null>(null);

  // Interactive workflows
  const [messages, setMessages] = useState<
    Array<{ id: string; senderRole: string; senderName: string; text: string; createdAt: string }>
  >([]);
  const [messageText, setMessageText] = useState("");
  const [visitDate, setVisitDate] = useState("2026-12-20");
  const [visitSlot, setVisitSlot] = useState("11:00 AM - 12:00 PM");
  const [visitType, setVisitType] = useState<"IN_PERSON" | "VIDEO_TOUR">("IN_PERSON");
  const [moveInDate, setMoveInDate] = useState("2027-01-01");
  const [durationMonths, setDurationMonths] = useState("11");

  const activeMedia = media.find((m) => m.id === activeMediaId) ?? media[0] ?? null;
  const isPublished = listing.status === "PUBLISHED";
  const isUnlocked = user?.unlockedListingIds.includes(listing.id) ?? false;
  const isSaved = user?.wishlistIds.includes(listing.id) ?? false;
  const statusBadge = getStatusBadgeStyle(listing.status);

  useEffect(() => {
    if (!user) return;
    if (user.unlockedListingIds.includes(listing.id) || listing.ownerId === user.id) {
      fetch(`/api/listings/${listing.id}/messages`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.messages) setMessages(d.messages);
        })
        .catch(() => null);
    }
  }, [user, listing.id, listing.ownerId]);

  async function handleToggleWishlist() {
    if (!user) {
      setBanner("Please sign in on the marketplace home page to save properties.");
      return;
    }
    const res = await fetch("/api/wishlist/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: listing.id }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser({ ...user, wishlistIds: data.wishlistIds });
    }
  }

  async function handleUnlockContact() {
    if (!user) {
      setBanner("Please sign in on the home page to unlock verified owner contact.");
      return;
    }
    const res = await fetch("/api/contacts/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: listing.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Could not unlock contact.");
      return;
    }
    setUser({
      ...user,
      contactCredits: data.contactCredits,
      unlockedListingIds: data.unlockedListingIds,
    });
    setBanner("Owner contact unlocked. You can now message the owner directly below.");
  }

  async function handleBuyStarterCredits() {
    const res = await fetch("/api/credits/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: "starter" }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user);
      setBanner("Added 5 contact credits (Starter Pack).");
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!messageText.trim()) return;
    const res = await fetch(`/api/listings/${listing.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: messageText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Could not send message.");
      return;
    }
    setMessages(data.messages ?? []);
    setMessageText("");
  }

  async function handleScheduleVisit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId: listing.id,
        date: visitDate,
        timeSlot: visitSlot,
        visitType,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Could not schedule visit.");
      return;
    }
    setBanner(`Visit confirmed for ${visitDate} (${visitSlot}).`);
  }

  async function handleCreateAgreement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/agreements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId: listing.id,
        moveInDate,
        durationMonths: Number(durationMonths),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Could not prepare agreement draft.");
      return;
    }
    setBanner(data.agreement.legalExecutionNotice);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Marketplace
            </Link>
            <span className="hidden font-mono text-xs text-slate-500 sm:inline">{listing.referenceNo}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusBadge.className}`}>
              {statusBadge.label}
            </span>
            {user?.activeUserType === "OWNER" && (
              <Link
                href="/owner"
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800"
              >
                Owner Dashboard
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {!isPublished && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <div className="font-bold">Private Option C Preview — Not Publicly Visible</div>
              <p className="mt-0.5 text-xs text-amber-900">
                This listing is currently in <strong>{listing.status}</strong> status. Public search and unauthenticated URL lookups return 404 until independent verification and Admin approval complete.
              </p>
            </div>
          </div>
        )}

        {banner && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-950">
            <span>{banner}</span>
            <button type="button" onClick={() => setBanner(null)} className="text-xs font-semibold hover:underline">
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Media Gallery + Description + Category Specs */}
          <div className="space-y-6 lg:col-span-8">
            {/* Private Signed-URL Media Gallery */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {activeMedia ? (
                <div>
                  <div className="relative flex h-80 items-center justify-center bg-slate-900 sm:h-96">
                    {activeMedia.mimeType === "application/pdf" ? (
                      <div className="text-center text-white">
                        <FileText className="mx-auto h-12 w-12 text-indigo-300" />
                        <div className="mt-2 text-sm font-semibold">{activeMedia.fileName}</div>
                        <a
                          href={activeMedia.signedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          Open Signed PDF Document
                        </a>
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeMedia.signedUrl}
                        alt={activeMedia.caption || listing.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-medium text-slate-100 backdrop-blur-sm">
                      <Lock className="h-3 w-3 text-emerald-400" />
                      Private Bucket · Signed URL (Expires {new Date(activeMedia.signedUrlExpiresAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })})
                    </div>
                  </div>
                  {media.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto border-t border-slate-200 bg-slate-50 p-3">
                      {media.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setActiveMediaId(m.id)}
                          className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                            m.id === activeMedia.id
                              ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span>{m.caption || m.fileName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className={`bg-gradient-to-br ${listing.accent} p-8 text-white`}>
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-white/80">
                    <span>
                      {listing.category} · {getPropertyTypeLabel(listing.category, listing.propertyTypeCode)}
                    </span>
                    <span className="font-mono">{listing.referenceNo}</span>
                  </div>
                  <div className="mt-10 flex items-center gap-2 text-sm text-white/90">
                    <Building2 className="h-5 w-5" />
                    <span>No photos uploaded yet — private media vault ready for owner uploads.</span>
                  </div>
                </div>
              )}

              {/* Title & Core Summary */}
              <div className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-700">
                      <span className="rounded-md bg-indigo-50 px-2.5 py-1">
                        {getPropertyTypeLabel(listing.category, listing.propertyTypeCode)}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700">
                        For {listing.listingType === "SALE" ? "Sale" : "Rent / Lease"}
                      </span>
                    </div>
                    <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{listing.title}</h1>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin className="h-4 w-4 text-indigo-600" />
                      {listing.neighborhood}, {listing.cityName}, India
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-3xl font-bold text-indigo-900">
                      {listing.price >= 1_000_000 ? formatInrCompact(listing.price) : formatInr(listing.price)}
                      {listing.priceSuffix && (
                        <span className="text-base font-medium text-slate-500">{listing.priceSuffix}</span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Exact: {formatInr(listing.price)} {listing.priceSuffix}
                    </div>
                  </div>
                </div>

                {listing.description && (
                  <p className="mt-5 text-sm leading-relaxed text-slate-700">{listing.description}</p>
                )}

                {listing.highlights.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {listing.highlights.map((hl) => (
                      <span
                        key={hl}
                        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-xs font-semibold text-indigo-900"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" /> {hl}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Category-Specific Specifications */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                {listing.category} Technical Specifications
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <SpecItem label="Total Area" value={`${listing.areaSqft.toLocaleString("en-IN")} sq.ft`} />
                <SpecItem label="Condition / Status" value={listing.furnished} />
                <SpecItem label="City" value={`${listing.cityName}, IN`} />

                {listing.category === "RESIDENTIAL" && (
                  <>
                    <SpecItem
                      label="Configuration"
                      value={listing.residentialDetails?.bhkConfig || (listing.bedrooms != null ? `${listing.bedrooms} BHK` : null)}
                    />
                    <SpecItem label="Bathrooms" value={listing.bathrooms} />
                    <SpecItem label="Balconies" value={listing.residentialDetails?.balconies} />
                    <SpecItem
                      label="Floor"
                      value={
                        listing.residentialDetails?.floorNumber != null
                          ? `${listing.residentialDetails.floorNumber} of ${listing.residentialDetails.totalFloors ?? "-"}`
                          : null
                      }
                    />
                    <SpecItem label="Facing" value={listing.residentialDetails?.facing} />
                    <SpecItem label="Parking Slots" value={listing.residentialDetails?.parkingSlots} />
                    <SpecItem label="Property Age" value={listing.residentialDetails?.ageOfProperty} />
                    <SpecItem label="Preferred Tenants" value={listing.residentialDetails?.preferredTenants} />
                    <SpecItem label="RERA Registration" value={listing.residentialDetails?.reraId} />
                  </>
                )}

                {listing.category === "COMMERCIAL" && listing.commercialDetails && (
                  <>
                    <SpecItem
                      label="Carpet Area"
                      value={
                        listing.commercialDetails.carpetAreaSqft
                          ? `${listing.commercialDetails.carpetAreaSqft.toLocaleString("en-IN")} sq.ft`
                          : null
                      }
                    />
                    <SpecItem label="Workstations" value={listing.commercialDetails.workstations} />
                    <SpecItem label="Private Cabins" value={listing.commercialDetails.cabins} />
                    <SpecItem label="Meeting Rooms" value={listing.commercialDetails.meetingRooms} />
                    <SpecItem label="Washrooms" value={listing.commercialDetails.washrooms} />
                    <SpecItem label="Pantry" value={listing.commercialDetails.pantryAvailable} />
                    <SpecItem
                      label="DG Power Backup"
                      value={
                        listing.commercialDetails.powerBackupKva != null
                          ? `${listing.commercialDetails.powerBackupKva} kVA`
                          : null
                      }
                    />
                    <SpecItem label="Fire NOC" value={listing.commercialDetails.fireNoc} />
                    <SpecItem label="Occupancy Cert (OC)" value={listing.commercialDetails.occupancyCertificate} />
                    <SpecItem
                      label="Lock-In Period"
                      value={
                        listing.commercialDetails.lockInMonths != null
                          ? `${listing.commercialDetails.lockInMonths} Months`
                          : null
                      }
                    />
                  </>
                )}

                {listing.category === "INDUSTRIAL" && listing.industrialDetails && (
                  <>
                    <SpecItem
                      label="Plot Area"
                      value={
                        listing.industrialDetails.plotAreaSqft
                          ? `${listing.industrialDetails.plotAreaSqft.toLocaleString("en-IN")} sq.ft`
                          : null
                      }
                    />
                    <SpecItem
                      label="Clear Eaves Height"
                      value={
                        listing.industrialDetails.clearHeightFt != null
                          ? `${listing.industrialDetails.clearHeightFt} ft`
                          : null
                      }
                    />
                    <SpecItem
                      label="Power Load"
                      value={
                        listing.industrialDetails.powerLoadKw != null
                          ? `${listing.industrialDetails.powerLoadKw} kW`
                          : null
                      }
                    />
                    <SpecItem label="Loading Docks" value={listing.industrialDetails.loadingDocks} />
                    <SpecItem
                      label="Floor Load Capacity"
                      value={
                        listing.industrialDetails.floorLoadKgSqm != null
                          ? `${listing.industrialDetails.floorLoadKgSqm} kg/sq.m`
                          : null
                      }
                    />
                    <SpecItem label="EOT Crane Provision" value={listing.industrialDetails.craneProvision} />
                    <SpecItem label="Effluent Treatment (ETP)" value={listing.industrialDetails.effluentTreatmentPlant} />
                    <SpecItem label="Pollution Board NOC" value={listing.industrialDetails.pollutionBoardNoc} />
                    <SpecItem
                      label="Approach Road Width"
                      value={
                        listing.industrialDetails.roadWidthFt != null
                          ? `${listing.industrialDetails.roadWidthFt} ft`
                          : null
                      }
                    />
                    <SpecItem label="Zoning" value={listing.industrialDetails.zoningClassification} />
                  </>
                )}

                {listing.category === "LAND" && listing.landDetails && (
                  <>
                    <SpecItem label="Dimensions" value={listing.landDetails.dimensionsFt} />
                    <SpecItem
                      label="Land Use Zone"
                      value={listing.landDetails.landUseZone.replaceAll("_", " ")}
                    />
                    <SpecItem
                      label="Conversion Status"
                      value={listing.landDetails.conversionStatus.replaceAll("_", " ")}
                    />
                    <SpecItem label="Open Sides" value={listing.landDetails.openSides} />
                    <SpecItem
                      label="Road Width"
                      value={listing.landDetails.roadWidthFt != null ? `${listing.landDetails.roadWidthFt} ft` : null}
                    />
                    <SpecItem label="FSI / FAR" value={listing.landDetails.fsiFar} />
                    <SpecItem label="Corner Plot" value={listing.landDetails.cornerPlot} />
                    <SpecItem label="Boundary Wall" value={listing.landDetails.boundaryWall} />
                    <SpecItem label="Water Connection" value={listing.landDetails.waterConnection} />
                    <SpecItem label="Electricity Connection" value={listing.landDetails.electricityConnection} />
                  </>
                )}
              </div>

              {listing.amenities.length > 0 && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Amenities &amp; Features
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {listing.amenities.map((am) => (
                      <span key={am} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                        {am}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Verification Breakdown + Buyer/Owner Actions */}
          <div className="space-y-6 lg:col-span-4">
            {/* 3-Tier Verification Breakdown */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">Verification Indicators</h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Three independent checks — never a vague guarantee.
              </p>
              <div className="mt-4 space-y-2.5 text-xs">
                {[
                  { label: "Identity Verified", ok: listing.identityVerified },
                  { label: "Document Authenticity Checked", ok: listing.documentAuthenticityChecked },
                  { label: "Ownership / Authority Verified", ok: listing.ownershipAuthorityVerified },
                ].map((tier) => (
                  <div
                    key={tier.label}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 font-semibold ${
                      tier.ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-amber-200 bg-amber-50 text-amber-900"
                    }`}
                  >
                    <span>{tier.label}</span>
                    {tier.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Clock className="h-4 w-4" />}
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-500">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  Verification reflects reviewed evidence submitted on ARISE and is not a legal guarantee of clear title.
                </span>
              </div>
            </section>

            {/* Buyer / Tenant Actions */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Verified Owner</div>
                  <div className="text-sm font-bold text-slate-900">{listing.ownerName}</div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    isSaved
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" fill={isSaved ? "currentColor" : "none"} />
                  {isSaved ? "Saved" : "Save"}
                </button>
              </div>

              {isPublished && (
                <>
                  {!isUnlocked ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={handleUnlockContact}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800"
                      >
                        <KeyRound className="h-4 w-4" /> Unlock Owner Contact (1 Credit)
                      </button>
                      {user && user.contactCredits === 0 && (
                        <button
                          type="button"
                          onClick={handleBuyStarterCredits}
                          className="w-full rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                        >
                          Buy 5 Credits (Starter Pack ₹199)
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                      <div className="flex items-center gap-1.5 font-bold">
                        <Unlock className="h-4 w-4 text-emerald-700" /> Contact Unlocked
                      </div>
                      <p className="mt-1">Direct enquiry channel enabled with {listing.ownerName}.</p>
                    </div>
                  )}

                  {/* Messaging */}
                  {isUnlocked && (
                    <form onSubmit={handleSendMessage} className="space-y-2 border-t border-slate-100 pt-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <MessageSquare className="h-3.5 w-3.5 text-indigo-600" /> Direct Messages ({messages.length})
                      </div>
                      <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg bg-slate-50 p-2 text-xs">
                        {messages.length === 0 ? (
                          <div className="text-slate-400">Start a conversation with the verified owner.</div>
                        ) : (
                          messages.map((m) => (
                            <div key={m.id} className="rounded-md bg-white p-2 shadow-xs">
                              <span className="font-semibold text-indigo-900">{m.senderName}: </span>
                              <span className="text-slate-700">{m.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={messageText}
                          onChange={(e) => setMessageText(e.target.value)}
                          placeholder="Ask about availability or docs..."
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Send
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Schedule Visit */}
                  {user && (
                    <form onSubmit={handleScheduleVisit} className="space-y-2 border-t border-slate-100 pt-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Calendar className="h-3.5 w-3.5 text-indigo-600" /> Schedule Inspection Visit
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                        <select
                          value={visitType}
                          onChange={(e) => setVisitType(e.target.value as "IN_PERSON" | "VIDEO_TOUR")}
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        >
                          <option value="IN_PERSON">In-Person</option>
                          <option value="VIDEO_TOUR">Video Tour</option>
                        </select>
                      </div>
                      <select
                        value={visitSlot}
                        onChange={(e) => setVisitSlot(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      >
                        <option value="11:00 AM - 12:00 PM">11:00 AM - 12:00 PM</option>
                        <option value="03:00 PM - 04:00 PM">03:00 PM - 04:00 PM</option>
                        <option value="05:30 PM - 06:30 PM">05:30 PM - 06:30 PM</option>
                      </select>
                      <button
                        type="submit"
                        className="w-full rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Request Visit Slot
                      </button>
                    </form>
                  )}

                  {/* Prepare Agreement Draft */}
                  {user && (
                    <form onSubmit={handleCreateAgreement} className="space-y-2 border-t border-slate-100 pt-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <FileText className="h-3.5 w-3.5 text-indigo-600" /> Prepare Agreement Draft
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={moveInDate}
                          onChange={(e) => setMoveInDate(e.target.value)}
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={durationMonths}
                          onChange={(e) => setDurationMonths(e.target.value)}
                          placeholder="Months"
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-lg border border-indigo-200 bg-indigo-50 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                      >
                        Generate Agreement Draft
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
