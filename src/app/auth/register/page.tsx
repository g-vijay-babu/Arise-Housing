"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building, CheckCircle2, UserCheck, Users } from "lucide-react";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { DemoBanner } from "@/components/ui/DemoBanner";

type AccountCategory = "BUYER_TENANT" | "OWNER_LANDLORD" | "REPRESENTATIVE";

export default function RegisterPage() {
  const [category, setCategory] = useState<AccountCategory>("BUYER_TENANT");
  const [step, setStep] = useState<"CATEGORY" | "DETAILS" | "OTP_VERIFY">("CATEGORY");

  // Shared fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Journey 1: Buyer / Tenant specific
  const [buyerIntent, setBuyerIntent] = useState<"BUY" | "RENT" | "BOTH">("BUY");
  const [budgetRange, setBudgetRange] = useState("₹50L – ₹1.5 Cr");

  // Journey 2: Seller / Owner / Landlord specific
  const [ownerType, setOwnerType] = useState<"INDIVIDUAL_OWNER" | "COMPANY_BUILDER" | "CO_OWNER">("INDIVIDUAL_OWNER");
  const [propertyCategory, setPropertyCategory] = useState("RESIDENTIAL");
  const [ownershipReady, setOwnershipReady] = useState(false);

  // Representative specific
  const [reraNo, setReraNo] = useState("");

  // Step 3: OTP verification screen
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  function handleDetailsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.includes("@") || phone.trim().length < 10) {
      setError("Please provide both a valid email and an Indian mobile number (+91).");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    if (!termsAccepted) {
      setError("Please accept the India DPDP privacy notice and platform terms.");
      return;
    }
    if (category === "OWNER_LANDLORD" && !ownershipReady) {
      setError("Please confirm you hold ownership/authority documents for Option C review.");
      return;
    }
    setDemoNotice(
      `DEMO PREVIEW: Registration step validated for ${category.replaceAll("_", " ")}. Proceed to mock OTP verification.`
    );
    setStep("OTP_VERIFY");
  }

  function handleVerifySubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Please enter a 6-digit verification code.");
      return;
    }
    setDemoNotice(
      `DEMO PREVIEW: Mock OTP ${otpCode} validated for ${fullName} (${category.replaceAll("_", " ")}). No real account was created.`
    );
  }

  return (
    <AuthFrame
      title="Create Your India Account."
      subtitle="Select your account category to start a tailored Buyer/Tenant, Property Owner, or Representative onboarding journey."
      activePath="/auth/register"
    >
      <div className="space-y-5">
        <DemoBanner actionNotice={demoNotice} />

        {/* Step Indicator */}
        <div className="flex items-center gap-2 text-xs font-semibold">
          {[
            { id: "CATEGORY", label: "1. Account Category" },
            { id: "DETAILS", label: "2. Journey Details" },
            { id: "OTP_VERIFY", label: "3. Email / Mobile Verify" },
          ].map((s) => (
            <div
              key={s.id}
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-center ${
                step === s.id
                  ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 text-slate-500"
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        {step === "CATEGORY" && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">Choose Account Category</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  id: "BUYER_TENANT" as const,
                  icon: Users,
                  title: "Buyer / Tenant",
                  desc: "Search verified homes & commercial spaces, save wishlists, unlock owner contacts, and book visits.",
                },
                {
                  id: "OWNER_LANDLORD" as const,
                  icon: Building,
                  title: "Seller / Owner / Landlord",
                  desc: "Create Option C private drafts, upload title evidence, manage visits, and authorise agents.",
                },
                {
                  id: "REPRESENTATIVE" as const,
                  icon: UserCheck,
                  title: "Representative / Broker",
                  desc: "Act on behalf of owners under explicit, property-specific scoped permissions.",
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = category === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategory(opt.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${active ? "text-indigo-700" : "text-slate-500"}`} />
                    <div className="mt-2.5 text-sm font-bold text-slate-900">{opt.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep("DETAILS")}
              className="w-full rounded-xl bg-indigo-700 py-3 text-sm font-semibold text-white hover:bg-indigo-800"
            >
              Continue as {category === "BUYER_TENANT" ? "Buyer / Tenant" : category === "OWNER_LANDLORD" ? "Seller / Owner / Landlord" : "Representative"}
            </button>
          </div>
        )}

        {step === "DETAILS" && (
          <form onSubmit={handleDetailsSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {category === "BUYER_TENANT"
                  ? "Customer Journey 1: Buyer / Tenant Registration"
                  : category === "OWNER_LANDLORD"
                  ? "Customer Journey 2: Seller / Owner / Landlord Registration"
                  : "Professional Representative Registration"}
              </h2>
              <button
                type="button"
                onClick={() => setStep("CATEGORY")}
                className="text-xs font-semibold text-indigo-700 hover:underline"
              >
                Change category
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Legal Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Primary City (India)</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option>Bengaluru</option>
                  <option>Mumbai</option>
                  <option>Delhi NCR</option>
                  <option>Hyderabad</option>
                  <option>Pune</option>
                  <option>Chennai</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Mobile Number (+91)</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Journey-Specific Fields */}
            {category === "BUYER_TENANT" && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Looking To</label>
                  <select
                    value={buyerIntent}
                    onChange={(e) => setBuyerIntent(e.target.value as typeof buyerIntent)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="BUY">Buy Property</option>
                    <option value="RENT">Rent / Lease Property</option>
                    <option value="BOTH">Both Buy &amp; Rent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Target Budget</label>
                  <select
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option>Under ₹50L / ₹35k mo</option>
                    <option>₹50L – ₹1.5 Cr</option>
                    <option>₹1.5 Cr – ₹5 Cr</option>
                    <option>Above ₹5 Cr</option>
                  </select>
                </div>
              </div>
            )}

            {category === "OWNER_LANDLORD" && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Ownership Capacity</label>
                    <select
                      value={ownerType}
                      onChange={(e) => setOwnerType(e.target.value as typeof ownerType)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="INDIVIDUAL_OWNER">Individual Property Owner</option>
                      <option value="CO_OWNER">Joint / Co-Owner</option>
                      <option value="COMPANY_BUILDER">Company / Corporate Landlord</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Primary Asset Category</label>
                    <select
                      value={propertyCategory}
                      onChange={(e) => setPropertyCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="RESIDENTIAL">Residential</option>
                      <option value="COMMERCIAL">Commercial</option>
                      <option value="INDUSTRIAL">Industrial</option>
                      <option value="LAND">Land &amp; Plots</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-start gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={ownershipReady}
                    onChange={(e) => setOwnershipReady(e.target.checked)}
                    className="mt-0.5"
                  />
                  I understand all listings start as private drafts under Option C until ownership evidence is verified.
                </label>
              </div>
            )}

            {category === "REPRESENTATIVE" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <label className="block text-xs font-semibold text-slate-700">RERA Registration ID (Optional)</label>
                <input
                  type="text"
                  value={reraNo}
                  onChange={(e) => setReraNo(e.target.value)}
                  placeholder="PRM/KA/RERA/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">Create Password (min 10 chars)</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5"
              />
              I agree to the India DPDP Act 2023 privacy policy and Arise Global Properties terms of service.
            </label>

            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-700 py-3 text-sm font-semibold text-white hover:bg-indigo-800"
            >
              Continue to Email / Mobile Verification
            </button>
          </form>
        )}

        {step === "OTP_VERIFY" && (
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Verify Email &amp; Mobile
            </div>
            <p className="text-xs text-slate-600">
              Enter a 6-digit demonstration code to preview verification for <strong>{email}</strong> / <strong>{phone}</strong>.
            </p>
            <input
              type="text"
              required
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="123456"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-xl tracking-widest"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep("DETAILS")}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700"
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Complete Demo Verification
              </button>
            </div>
          </form>
        )}

        <div className="border-t border-slate-100 pt-4 text-xs text-slate-600">
          Already registered?{" "}
          <Link href="/auth/login" className="font-bold text-indigo-700 hover:underline">
            Sign in here
          </Link>
        </div>
      </div>
    </AuthFrame>
  );
}
