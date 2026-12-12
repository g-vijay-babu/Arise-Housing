"use client";

import React, { useState } from "react";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { DemoBanner } from "@/components/ui/DemoBanner";

export default function VerifyChannelPage() {
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter a 6-digit OTP code.");
      return;
    }
    setDemoNotice(
      `DEMO PREVIEW: ${channel.toUpperCase()} OTP verification screen validated for "${target || "demo user"}". No real verification state was persisted.`
    );
  }

  return (
    <AuthFrame
      title="Email & Mobile Verification."
      subtitle="Verify your primary Gmail/Email or Indian mobile number (+91) with a 6-digit OTP."
      activePath="/auth/verify"
    >
      <div className="space-y-5">
        <DemoBanner actionNotice={demoNotice} />
        <h2 className="text-lg font-bold text-slate-900">Verify Contact Channel</h2>
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChannel("email")}
              className={`rounded-lg border py-2 ${
                channel === "email" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200"
              }`}
            >
              Email Verification
            </button>
            <button
              type="button"
              onClick={() => setChannel("phone")}
              className={`rounded-lg border py-2 ${
                channel === "phone" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200"
              }`}
            >
              Mobile (+91) Verification
            </button>
          </div>
          <input
            type="text"
            required
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={channel === "email" ? "name@gmail.com" : "+91 9876543210"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="6-digit OTP"
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono text-lg tracking-widest"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Verify Code (Demo)
          </button>
        </form>
      </div>
    </AuthFrame>
  );
}
