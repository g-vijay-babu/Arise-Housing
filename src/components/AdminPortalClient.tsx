"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AdminPortalType, CountryConfig, PublicUser } from "@/types/domain";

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

  const [sessionUser, setSessionUser] = useState<PublicUser | null>(null);
  const [mfaLevel, setMfaLevel] = useState<string | null>(null);
  const [countries, setCountries] = useState<CountryConfig[]>([]);

  useEffect(() => {
    fetch(`/api/admin-auth/me?portal=${portalType}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setSessionUser(data.user);
          setMfaLevel(data.mfaLevel);
          if (isSuper) {
            fetch("/api/super-admin/countries")
              .then((cr) => (cr.ok ? cr.json() : null))
              .then((cd) => {
                if (cd?.countries) setCountries(cd.countries);
              })
              .catch(() => null);
          }
        }
      })
      .catch(() => null);
  }, [portalType, isSuper]);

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
      setChallengeId(null);
      setPassword("");
      setMfaCode("");
      if (isSuper) {
        const cr = await fetch("/api/super-admin/countries");
        if (cr.ok) {
          const cd = await cr.json();
          setCountries(cd.countries ?? []);
        }
      }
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
    setCountries([]);
  }

  return (
    <div className={`min-h-screen ${isSuper ? "bg-slate-950 text-slate-100" : "bg-slate-900 text-slate-100"}`}>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-6">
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
          {sessionUser && (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10"
            >
              Revoke &amp; Sign Out
            </button>
          )}
        </div>

        {!sessionUser ? (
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
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <ShieldCheck className="h-5 w-5" /> Authenticated via {mfaLevel} MFA
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Signed in as {sessionUser.fullName} ({sessionUser.email}) · Roles: {sessionUser.roles.join(", ")}
              </div>
            </div>

            {isSuper && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <h2 className="text-base font-bold">Country Launch Status (India-Only Launch Lock)</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Only India (IN) is enabled at launch. Non-India countries require all 12 compliance checks and fresh MFA re-authentication.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {countries.map((c) => (
                    <div
                      key={c.code}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-xs"
                    >
                      <span>
                        {c.flag} {c.name} ({c.code})
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          c.isEnabled
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {c.launchStatus}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
