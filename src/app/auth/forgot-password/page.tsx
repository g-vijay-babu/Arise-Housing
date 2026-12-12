"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { DemoBanner } from "@/components/ui/DemoBanner";

export default function ForgotPasswordPage() {
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [identifier, setIdentifier] = useState("");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDemoNotice(
      `DEMO PREVIEW: Password reset request validated for "${identifier}" via ${channel}. No real email or SMS was dispatched.`
    );
  }

  return (
    <AuthFrame
      title="Recover Account Access."
      subtitle="Request a password reset link or OTP to your registered Indian email or mobile number."
      activePath="/auth/forgot-password"
    >
      <div className="space-y-5">
        <DemoBanner actionNotice={demoNotice} />
        <h2 className="text-lg font-bold text-slate-900">Forgot Password</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChannel("email")}
              className={`rounded-lg border py-2 ${
                channel === "email" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200"
              }`}
            >
              Registered Email
            </button>
            <button
              type="button"
              onClick={() => setChannel("phone")}
              className={`rounded-lg border py-2 ${
                channel === "phone" ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-200"
              }`}
            >
              Registered Phone (+91)
            </button>
          </div>
          <input
            type={channel === "email" ? "email" : "tel"}
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={channel === "email" ? "name@gmail.com" : "+91 9876543210"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-700 py-3 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            Send Reset Instructions (Demo)
          </button>
        </form>
        <div className="flex justify-between border-t border-slate-100 pt-4 text-xs">
          <Link href="/auth/reset-password" className="font-semibold text-indigo-700 hover:underline">
            Proceed to Reset Password screen →
          </Link>
          <Link href="/auth/login" className="text-slate-600 hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </AuthFrame>
  );
}
