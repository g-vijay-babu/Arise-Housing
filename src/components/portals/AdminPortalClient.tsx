"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PortalShell } from "@/components/ui/PortalShell";
import { formatInr, getStatusBadgeStyle } from "@/lib/format/india";
import { INITIAL_COUNTRIES } from "@/modules/countries/catalog";
import { DEMO_ADMIN_EXTRA } from "@/modules/demo/frontend-demo-data";
import type {
  AdminAccessAuditEvent,
  AdminPortalType,
  CountryConfig,
  PropertyListingRecord,
  PublicUser,
} from "@/types/domain";

export default function AdminPortalClient({ portalType }: { portalType: AdminPortalType }) {
  const isSuper = portalType === "SUPER_ADMIN";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [mfaMethod, setMfaMethod] = useState<"TOTP" | "EMAIL_OTP" | "RECOVERY_CODE">("TOTP");
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [previewDemo, setPreviewDemo] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("overview");

  const [sessionUser, setSessionUser] = useState<PublicUser | null>(null);
  const [mfaLevel, setMfaLevel] = useState<string | null>(null);
  const [countries, setCountries] = useState<CountryConfig[]>([]);
  const [listings, setListings] = useState<PropertyListingRecord[]>([]);
  const [listingFilter, setListingFilter] = useState<string>("PENDING");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<AdminAccessAuditEvent[]>([]);

  // Super Admin create-admin form state
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");

  const loadPortalData = useCallback(
    async (statusFilter = listingFilter) => {
      const lr = await fetch(`/api/admin/listings?status=${encodeURIComponent(statusFilter)}`);
      if (lr.ok) {
        const ld = await lr.json();
        setListings(ld.listings ?? []);
      }
      if (isSuper) {
        const [cr, ar] = await Promise.all([
          fetch("/api/super-admin/countries"),
          fetch("/api/super-admin/audit"),
        ]);
        if (cr.ok) {
          const cd = await cr.json();
          setCountries(cd.countries ?? []);
        }
        if (ar.ok) {
          const ad = await ar.json();
          setAuditLogs(ad.adminAccessAuditLogs ?? []);
        }
      }
    },
    [isSuper, listingFilter]
  );

  useEffect(() => {
    fetch(`/api/admin-auth/me?portal=${portalType}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setSessionUser(data.user);
          setMfaLevel(data.mfaLevel);
          void loadPortalData("PENDING");
        }
      })
      .catch(() => null);
  }, [portalType, loadPortalData]);

  async function handleStep1Login(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portalType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      setChallengeId(data.challengeId);
      setInfo("Step 1 verified. Complete fresh second-factor verification to unlock dashboard access.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendFallbackOtp() {
    if (!challengeId) return;
    setError(null);
    const res = await fetch("/api/admin-auth/fallback-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not send fallback OTP.");
      return;
    }
    setMfaMethod("EMAIL_OTP");
    setInfo(`One-time code sent to pre-verified address ${data.maskedDestination}.`);
  }

  async function handleStep2Mfa(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin-auth/verify-mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          portalType,
          method: mfaMethod,
          code: mfaCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "MFA verification failed.");
        return;
      }
      setSessionUser(data.user);
      setMfaLevel(data.mfaLevel);
      setPreviewDemo(false);
      setChallengeId(null);
      setPassword("");
      setMfaCode("");
      await loadPortalData(listingFilter);
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveListing(listingId: string) {
    if (previewDemo && !sessionUser) {
      setDemoNotice(`DEMO PREVIEW: Simulated approval for listing ${listingId}. No real listing was published.`);
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/listings/${listingId}/approve`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not approve listing.");
        return;
      }
      setInfo(`Listing "${data.listing.title}" (${data.listing.referenceNo}) approved and published.`);
      await loadPortalData(listingFilter);
    } finally {
      setBusy(false);
    }
  }

  async function handleModerateListing(
    listingId: string,
    action: "REQUEST_DOCUMENTS" | "REJECT"
  ) {
    const reason = (reviewNotes[listingId] ?? "").trim();
    if (reason.length < 5) {
      setError("Please enter a review note (at least 5 characters) before requesting docs or rejecting.");
      return;
    }
    if (previewDemo && !sessionUser) {
      setDemoNotice(`DEMO PREVIEW: Simulated ${action} for ${listingId} ("${reason}"). No real status changed.`);
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/listings/${listingId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update listing review status.");
        return;
      }
      setInfo(`Listing ${data.listing.referenceNo} marked ${data.listing.status.replaceAll("_", " ")}.`);
      await loadPortalData(listingFilter);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (previewDemo && !sessionUser) {
      setDemoNotice(
        `DEMO PREVIEW: Admin creation form validated for ${newAdminEmail}. No real privileged account was created.`
      );
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/super-admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newAdminName,
          email: newAdminEmail,
          password: newAdminPassword,
          portalType: "ADMIN",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create admin account.");
        return;
      }
      setInfo(`Created Admin account for ${data.email}. Save TOTP URI & recovery codes securely.`);
      setNewAdminName("");
      setNewAdminEmail("");
      setNewAdminPassword("");
      await loadPortalData(listingFilter);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin-auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portalType }),
    });
    setSessionUser(null);
    setMfaLevel(null);
    setPreviewDemo(false);
    setCountries([]);
    setListings([]);
    setAuditLogs([]);
  }

  if (!sessionUser && !previewDemo) {
    return (
      <div className={`min-h-screen ${isSuper ? "bg-slate-950 text-slate-100" : "bg-slate-900 text-slate-100"}`}>
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-6">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  isSuper ? "bg-rose-600/20 text-rose-400" : "bg-amber-500/20 text-amber-400"
                }`}
              >
                {isSuper ? <ShieldAlert className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">
                  {isSuper ? "Super Administrator Portal" : "Administrator Portal"}
                </h1>
                <p className="text-xs text-slate-400">
                  ARISE GLOBAL PROPERTIES · Mandatory Fresh 2FA on Every Login · No Remember-Device Bypass
                </p>
              </div>
            </div>
            <Link
              href="/"
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              Public Marketplace
            </Link>
          </div>

          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-white/10 bg-white/5 p-6 shadow-2xl">
            {error && (
              <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}
            {info && (
              <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {info}
              </div>
            )}

            {!challengeId ? (
              <form onSubmit={handleStep1Login} className="space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Step 1 of 2 — Credential Verification
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Registered Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {busy ? "Verifying..." : "Continue to Mandatory 2FA"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleStep2Mfa} className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <KeyRound className="h-4 w-4" /> Step 2 of 2 — Fresh Second Factor
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                  {(["TOTP", "EMAIL_OTP", "RECOVERY_CODE"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMfaMethod(m)}
                      className={`rounded-lg border px-2 py-1.5 ${
                        mfaMethod === m
                          ? "border-indigo-400 bg-indigo-500/20 text-white"
                          : "border-white/10 text-slate-400"
                      }`}
                    >
                      {m === "TOTP" ? "Authenticator" : m === "EMAIL_OTP" ? "Email OTP" : "Recovery"}
                    </button>
                  ))}
                </div>

                {mfaMethod === "EMAIL_OTP" && (
                  <button
                    type="button"
                    onClick={handleSendFallbackOtp}
                    className="w-full rounded-lg border border-white/20 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Send OTP to Pre-Verified Email
                  </button>
                )}

                <input
                  type="text"
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder={mfaMethod === "RECOVERY_CODE" ? "XXXX-XXXX-XXXX" : "6-digit code"}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-center font-mono text-base tracking-widest text-white"
                />

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {busy ? "Checking MFA..." : "Verify 2FA & Open Portal"}
                </button>
              </form>
            )}

            <div className="mt-6 border-t border-white/10 pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setPreviewDemo(true);
                  setCountries(INITIAL_COUNTRIES);
                }}
                className="text-xs font-semibold text-amber-300 hover:underline"
              >
                Preview {isSuper ? "Super Admin" : "Admin"} UI Layout (Isolated Demo Mode — No Real Access)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const adminTabs = [
    { id: "overview", label: "Platform Overview" },
    { id: "approvals", label: "Listing Approvals", badge: listings.length },
    { id: "verification", label: "Ownership Verification" },
    { id: "customers", label: "Customer Management", badge: DEMO_ADMIN_EXTRA.customers.length },
    { id: "staff", label: "Staff Assignments", badge: DEMO_ADMIN_EXTRA.staffAssignments.length },
    { id: "complaints", label: "Complaints", badge: DEMO_ADMIN_EXTRA.complaints.length },
    { id: "payments", label: "Payments & Promotions" },
    { id: "reports", label: "Reports & Audit Views" },
  ];

  const superTabs = [
    { id: "overview", label: "Super Admin Dashboard" },
    { id: "admins", label: "Admin Management" },
    { id: "countries", label: "Country Activation", badge: countries.length || INITIAL_COUNTRIES.length },
    { id: "security", label: "Security Controls" },
    { id: "config", label: "Platform Configuration" },
    { id: "audit", label: "Privileged Audit Logs", badge: auditLogs.length },
    { id: "settings", label: "System Settings" },
  ];

  const activeCountries = countries.length ? countries : INITIAL_COUNTRIES;

  return (
    <PortalShell
      portalTitle={isSuper ? "Super Administrator Portal" : "Administrator Portal"}
      portalSubtitle="ARISE GLOBAL PROPERTIES · Mandatory 2FA & Option C Governance"
      roleBadge={isSuper ? "SUPER ADMIN" : "ADMIN"}
      accentClass={isSuper ? "bg-rose-700 text-white" : "bg-amber-600 text-white"}
      dark
      tabs={isSuper ? superTabs : adminTabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      headerRight={
        sessionUser ? (
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10"
          >
            Revoke &amp; Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPreviewDemo(false)}
            className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200"
          >
            Exit UI Preview
          </button>
        )
      }
    >
      {previewDemo && !sessionUser && (
        <DemoBanner
          title="Unauthenticated UI Layout Preview"
          message="You are viewing the Admin UI layout with isolated mock data. No real approvals, revocations, or admin actions can execute without fresh 2FA authentication."
          actionNotice={demoNotice}
        />
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {info && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {info}
        </div>
      )}

      {sessionUser && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <ShieldCheck className="h-5 w-5" /> Authenticated via {mfaLevel} MFA
          </div>
          <div className="mt-1 text-xs text-slate-300">
            Signed in as {sessionUser.fullName} ({sessionUser.email}) · Roles: {sessionUser.roles.join(", ")}
          </div>
        </div>
      )}

      {/* ADMIN PORTAL VIEWS (Section G) */}
      {!isSuper && (
        <>
          {activeTab === "overview" && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Pending Review", value: listings.filter((l) => l.status !== "PUBLISHED").length },
                { label: "Customers (Demo)", value: DEMO_ADMIN_EXTRA.customers.length },
                { label: "Open Complaints (Demo)", value: DEMO_ADMIN_EXTRA.complaints.length },
                { label: "Staff Cases (Demo)", value: DEMO_ADMIN_EXTRA.staffAssignments.length },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="text-xs text-slate-400">{k.label}</div>
                  <div className="mt-2 text-2xl font-bold text-white">{k.value}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "approvals" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Option C Listing Verification &amp; Approval Queue</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Review private drafts, verify ownership evidence, and approve listings for India marketplace publication.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                  {[
                    { id: "PENDING", label: "Pending" },
                    { id: "ALL", label: "All" },
                    { id: "PUBLISHED", label: "Published" },
                    { id: "ADDITIONAL_DOCUMENTS_REQUIRED", label: "Docs Req." },
                    { id: "REJECTED", label: "Rejected" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setListingFilter(tab.id);
                        if (sessionUser) void loadPortalData(tab.id);
                      }}
                      className={`rounded-lg border px-2.5 py-1 ${
                        listingFilter === tab.id
                          ? "border-indigo-400 bg-indigo-500/20 text-white"
                          : "border-white/10 text-slate-400 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {listings.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
                    No listings match filter &ldquo;{listingFilter}&rdquo;.
                  </div>
                ) : (
                  listings.map((item) => {
                    const badge = getStatusBadgeStyle(item.status);
                    return (
                      <div key={item.id} className="rounded-xl border border-white/10 bg-slate-900/80 p-4 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-slate-400">{item.referenceNo}</span>
                              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                                {badge.label}
                              </span>
                              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-200">
                                {item.category}
                              </span>
                            </div>
                            <div className="mt-1.5 text-sm font-bold text-white">{item.title}</div>
                            <div className="mt-0.5 text-slate-400">
                              {item.neighborhood}, {item.cityName} · {formatInr(item.price)}
                              {item.priceSuffix} · Owner: {item.ownerName}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/listings/${item.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 font-semibold text-slate-200 hover:bg-white/10"
                            >
                              <Eye className="h-3.5 w-3.5" /> Inspect
                            </Link>
                            {item.status !== "PUBLISHED" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApproveListing(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Publish
                              </button>
                            )}
                          </div>
                        </div>

                        {item.status !== "PUBLISHED" && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                            <input
                              type="text"
                              value={reviewNotes[item.id] ?? ""}
                              onChange={(e) =>
                                setReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              placeholder="Review note (required to request docs or reject)..."
                              className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleModerateListing(item.id, "REQUEST_DOCUMENTS")}
                              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/20"
                            >
                              Request Docs
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleModerateListing(item.id, "REJECT")}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 font-semibold text-rose-200 hover:bg-rose-500/20"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === "verification" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-xs">
              <h2 className="text-base font-bold">Ownership Verification Policy</h2>
              <p className="mt-1 text-slate-400">
                Reviewers cannot self-approve listings they created or own. All 3 verification flags (Identity, Document Authenticity, Ownership Authority) are set only upon formal approval.
              </p>
            </div>
          )}

          {activeTab === "customers" && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Customer Management (Demo)</h2>
              {DEMO_ADMIN_EXTRA.customers.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs">
                  <div>
                    <div className="font-bold text-white">{c.name} ({c.role})</div>
                    <div className="text-slate-400">{c.city} · Channel: {c.channel} · Credits: {c.credits}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoNotice(`DEMO PREVIEW: Toggled account review for ${c.name}.`)}
                    className="rounded-lg border border-white/20 px-3 py-1 font-semibold hover:bg-white/10"
                  >
                    Manage (Demo)
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "staff" && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Staff Verification Assignments (Demo)</h2>
              {DEMO_ADMIN_EXTRA.staffAssignments.map((s) => (
                <div key={s.caseId} className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs">
                  <div className="font-bold text-white">{s.caseId} · {s.listingRef}</div>
                  <div className="text-slate-400">Officer: {s.officer} · Legal: {s.legalReviewer} · Status: {s.status}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "complaints" && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Complaints &amp; Listing Reports (Demo)</h2>
              {DEMO_ADMIN_EXTRA.complaints.map((cmp) => (
                <div key={cmp.id} className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs">
                  <div className="font-bold text-white">{cmp.id} · {cmp.listingRef}</div>
                  <div className="text-slate-400">Reporter: {cmp.reporter} · {cmp.reason} ({cmp.status})</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "payments" && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Payments &amp; Promotions Ledger (Demo)</h2>
              {DEMO_ADMIN_EXTRA.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs">
                  <div>
                    <div className="font-bold text-white">{p.user} · {p.pack}</div>
                    <div className="text-slate-400">Gateway: {p.gateway} · Status: {p.status}</div>
                  </div>
                  <span className="font-mono font-bold text-emerald-300">{formatInr(p.amountInr)}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "reports" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-xs text-slate-300">
              <h2 className="text-base font-bold text-white">Operational Reports &amp; Audit Views</h2>
              <p className="mt-1 text-slate-400">
                India Launch Active · All Option C publication transitions are recorded in `listing_status_history` and `audit_logs`.
              </p>
            </div>
          )}
        </>
      )}

      {/* SUPER ADMIN PORTAL VIEWS (Section H) */}
      {isSuper && (
        <>
          {activeTab === "overview" && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Enabled Countries", value: activeCountries.filter((c) => c.isEnabled).length },
                { label: "Locked Countries", value: activeCountries.filter((c) => !c.isEnabled).length },
                { label: "Audit Events", value: auditLogs.length },
                { label: "Critical Re-Auth Window", value: "10 min" },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="text-xs text-slate-400">{k.label}</div>
                  <div className="mt-2 text-2xl font-bold text-white">{k.value}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "admins" && (
            <form onSubmit={handleCreateAdmin} className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Admin Account Management</h2>
              <p className="text-xs text-slate-400">
                Create a privileged Administrator account (requires recent TOTP re-authentication in live mode).
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Full Name"
                  className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="admin@ariseproperties.in"
                  className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  type="password"
                  required
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Min 12 chars password"
                  className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Create Administrator Account
              </button>
            </form>
          )}

          {activeTab === "countries" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Country Launch Status (India-Only Launch Lock)</h2>
              <p className="mt-1 text-xs text-slate-400">
                Only India (IN) is enabled at launch. Non-India countries require all 12 compliance checks and fresh MFA re-authentication.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeCountries.map((c) => (
                  <div
                    key={c.code}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-xs"
                  >
                    <span>
                      {c.flag} {c.name} ({c.code})
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        c.isEnabled ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {c.launchStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5 text-xs">
              <h2 className="text-base font-bold">Security Controls</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <div className="font-bold text-emerald-300">Envelope Encryption</div>
                  <div className="mt-1 text-slate-400">AES-256-GCM DEK/KEK with AAD binding</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <div className="font-bold text-amber-300">Mandatory 2FA</div>
                  <div className="mt-1 text-slate-400">Zero remember-device bypass for privileged portals</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <div className="font-bold text-rose-300">Session Revocation</div>
                  <div className="mt-1 text-slate-400">Immediate server-backed session invalidation</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "config" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-xs">
              <h2 className="text-base font-bold">Platform Configuration</h2>
              <ul className="mt-3 space-y-2 text-slate-300">
                <li>• Option C Publication Gate: <strong>STRICT (Always Draft / Pending on Create)</strong></li>
                <li>• Max Private Media per Listing: <strong>12 files (5 MB max, magic-byte checked)</strong></li>
                <li>• Signed Media URL TTL: <strong>15 minutes</strong></li>
              </ul>
            </div>
          )}

          {activeTab === "audit" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-base font-bold">Privileged Audit Logs ({auditLogs.length})</h2>
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <div className="text-xs text-slate-400">No privileged audit events recorded in current session.</div>
                ) : (
                  auditLogs.slice(0, 25).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-indigo-300">{ev.eventType}</span>
                        <span className="ml-2 text-slate-300">{ev.reason}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {ev.outcome} · {new Date(ev.createdAt).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "settings" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-xs">
              <h2 className="text-base font-bold">System Settings</h2>
              <p className="mt-1 text-slate-400">
                Data Protection Regime: DPDP Act 2023 · Privacy Policy Version: 2026.1 · Bootstrap Locked: Controlled by CLI.
              </p>
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
}
