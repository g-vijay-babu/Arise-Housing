"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { DemoBanner } from "@/components/ui/DemoBanner";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 10) {
      setError("New password must be at least 10 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setDemoNotice(
      "DEMO PREVIEW: Password reset form validated. No real credentials were updated."
    );
  }

  return (
    <AuthFrame
      title="Set a New Password."
      subtitle="Choose a strong password (minimum 10 characters) to secure your account."
      activePath="/auth/reset-password"
    >
      <div className="space-y-5">
        <DemoBanner actionNotice={demoNotice} />
        <h2 className="text-lg font-bold text-slate-900">Reset Password</h2>
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Reset Code / Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="6-digit code or reset token"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">New Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Confirm New Password</label>
            <input
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-700 py-3 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            Update Password (Demo)
          </button>
        </form>
        <div className="border-t border-slate-100 pt-4 text-xs">
          <Link href="/auth/login" className="font-semibold text-indigo-700 hover:underline">
            Return to Login
          </Link>
        </div>
      </div>
    </AuthFrame>
  );
}
