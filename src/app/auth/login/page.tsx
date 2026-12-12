"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Lock, Mail, Phone } from "lucide-react";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { DemoBanner } from "@/components/ui/DemoBanner";

export default function LoginPage() {
  const [authMethod, setAuthMethod] = useState<"PASSWORD" | "OTP">("OTP");
  const [channel, setChannel] = useState<"gmail" | "phone">("gmail");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberPublic, setRememberPublic] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError("Please enter your registered email or +91 phone number.");
      return;
    }
    if (authMethod === "PASSWORD" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setDemoNotice(
      authMethod === "OTP"
        ? `DEMO PREVIEW: Validated ${channel.toUpperCase()} OTP login request for "${identifier}". No real session was issued.`
        : `DEMO PREVIEW: Validated password login form for "${identifier}" (Remember device: ${rememberPublic ? "Yes" : "No"}). No real authentication occurred.`
    );
  }

  return (
    <AuthFrame
      title="Welcome Back to Arise."
      subtitle="Sign in to access your Buyer/Tenant, Property Owner, or Representative workspace."
      activePath="/auth/login"
    >
      <div className="space-y-5">
        <DemoBanner actionNotice={demoNotice} />

        <div className="flex gap-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setAuthMethod("OTP")}
            className={`flex-1 rounded-lg py-2 ${
              authMethod === "OTP" ? "bg-white text-indigo-800 shadow-sm" : "text-slate-600"
            }`}
          >
            OTP Sign-In (Recommended)
          </button>
          <button
            type="button"
            onClick={() => setAuthMethod("PASSWORD")}
            className={`flex-1 rounded-lg py-2 ${
              authMethod === "PASSWORD" ? "bg-white text-indigo-800 shadow-sm" : "text-slate-600"
            }`}
          >
            Password Sign-In
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChannel("gmail")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 ${
                channel === "gmail" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200 text-slate-600"
              }`}
            >
              <Mail className="h-3.5 w-3.5" /> Gmail / Email
            </button>
            <button
              type="button"
              onClick={() => setChannel("phone")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 ${
                channel === "phone" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200 text-slate-600"
              }`}
            >
              <Phone className="h-3.5 w-3.5" /> India Phone (+91)
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {channel === "gmail" ? "Email Address" : "Mobile Number (+91)"}
            </label>
            <input
              type={channel === "gmail" ? "email" : "tel"}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={channel === "gmail" ? "name@gmail.com" : "+91 9876543210"}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          {authMethod === "PASSWORD" && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <Link href="/auth/forgot-password" className="text-xs font-semibold text-indigo-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-600">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={rememberPublic}
                onChange={(e) => setRememberPublic(e.target.checked)}
              />
              Keep me signed in (Public portal only)
            </label>
            <Link href="/auth/verify" className="font-semibold text-indigo-700 hover:underline">
              Have an OTP code?
            </Link>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-700 py-3 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            {authMethod === "OTP" ? "Continue to OTP Verification" : "Sign In (Demo Preview)"}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <span>
            New to Arise?{" "}
            <Link href="/auth/register" className="font-bold text-indigo-700 hover:underline">
              Create an account
            </Link>
          </span>
          <div className="flex items-center gap-3">
            <Link href="/secure-admin-access" className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-700">
              <Lock className="h-3 w-3" /> Admin 2FA
            </Link>
            <Link href="/secure-super-admin-access" className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-700">
              <KeyRound className="h-3 w-3" /> Super Admin
            </Link>
          </div>
        </div>
      </div>
    </AuthFrame>
  );
}
