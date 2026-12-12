"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Coins,
  FileText,
  Heart,
  Home,
  MessageSquare,
  Search,
  UserCheck,
} from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PortalShell } from "@/components/ui/PortalShell";
import { formatInr } from "@/lib/format/india";
import { CREDIT_PLANS } from "@/modules/credits/plans";
import { DEMO_BUYER_STATE } from "@/modules/demo/frontend-demo-data";
import type { PropertyListingRecord } from "@/types/domain";

export default function BuyerPortalClient({
  publishedListings,
}: {
  publishedListings: PropertyListingRecord[];
}) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(
    publishedListings.slice(0, 2).map((l) => l.id)
  );
  const [creditBalance, setCreditBalance] = useState(DEMO_BUYER_STATE.profile.contactCredits);
  const [profileName, setProfileName] = useState(DEMO_BUYER_STATE.profile.fullName);
  const [profileCity, setProfileCity] = useState(DEMO_BUYER_STATE.profile.cityName);

  const savedListings = publishedListings.filter((l) => savedIds.includes(l.id));
  const recentListings = publishedListings.slice(0, 3);

  const tabs = [
    { id: "dashboard", label: "Dashboard" },
    { id: "saved", label: "Search & Saved", badge: savedListings.length },
    { id: "recent", label: "Recently Viewed", badge: recentListings.length },
    { id: "enquiries", label: "Enquiries", badge: DEMO_BUYER_STATE.enquiries.length },
    { id: "credits", label: "Credit Balance", badge: creditBalance },
    { id: "visits", label: "Visits & Tours", badge: DEMO_BUYER_STATE.visits.length },
    { id: "offers", label: "Offers & Applications", badge: DEMO_BUYER_STATE.offers.length },
    { id: "messages", label: "Messages & Agreements" },
    { id: "profile", label: "Profile & KYC" },
  ];

  return (
    <PortalShell
      portalTitle="Buyer / Tenant Portal"
      portalSubtitle="ARISE GLOBAL PROPERTIES · Discovery, Visits, Credits & Agreements"
      roleBadge="BUYER / TENANT"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      headerRight={
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
        >
          <Search className="h-3.5 w-3.5" /> Search Properties
        </Link>
      }
    >
      <DemoBanner actionNotice={demoNotice} />

      {activeTab === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Saved Properties", value: savedListings.length, icon: Heart },
              { label: "Contact Credits", value: creditBalance, icon: Coins },
              { label: "Scheduled Visits", value: DEMO_BUYER_STATE.visits.length, icon: Calendar },
              { label: "Active Enquiries", value: DEMO_BUYER_STATE.enquiries.length, icon: MessageSquare },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>{kpi.label}</span>
                    <Icon className="h-4 w-4 text-indigo-700" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">{kpi.value}</div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Upcoming Tours &amp; Next Actions</h2>
            <div className="mt-3 space-y-2">
              {DEMO_BUYER_STATE.visits.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{v.title}</div>
                    <div className="text-slate-600">
                      {v.listingRef} · {v.date} ({v.slot}) · {v.type.replaceAll("_", " ")}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                    {v.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "saved" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Saved Properties ({savedListings.length})</h2>
            <Link href="/search" className="text-xs font-semibold text-indigo-700 hover:underline">
              Explore more verified listings →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedListings.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono">{item.referenceNo}</span>
                  <span>{item.cityName}</span>
                </div>
                <h3 className="mt-1.5 text-base font-bold text-slate-900">{item.title}</h3>
                <div className="mt-1 text-sm font-bold text-indigo-800">
                  {formatInr(item.price)}
                  {item.priceSuffix}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <Link
                    href={`/listings/${item.id}`}
                    className="text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    View Property →
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSavedIds((prev) => prev.filter((id) => id !== item.id));
                      setDemoNotice(`DEMO PREVIEW: Removed ${item.referenceNo} from local preview wishlist.`);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "recent" && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Recently Viewed Properties</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {recentListings.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Home className="h-3.5 w-3.5 text-indigo-700" /> {item.category}
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900 line-clamp-2">{item.title}</div>
                <div className="mt-1 text-xs text-slate-500">{item.neighborhood}, {item.cityName}</div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">{formatInr(item.price)}{item.priceSuffix}</span>
                  <Link href={`/listings/${item.id}`} className="text-xs font-semibold text-indigo-700 hover:underline">
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "enquiries" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Enquiry Management</h2>
          {DEMO_BUYER_STATE.enquiries.map((e) => (
            <div key={e.id} className="rounded-xl border border-slate-200 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-slate-500">{e.listingRef} · {e.city}</span>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-800">{e.status}</span>
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">{e.title}</div>
              <p className="mt-1 text-slate-600">{e.lastMessage}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === "credits" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Enquiry Credit Balance: {creditBalance} Credits</h2>
                <p className="text-xs text-slate-600">
                  1 credit unlocks direct verified owner contact &amp; messaging for one listing.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {CREDIT_PLANS.map((plan) => (
                <div key={plan.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-bold text-slate-900">{plan.name}</div>
                  <div className="mt-1 text-lg font-bold text-indigo-800">₹{plan.priceInr}</div>
                  <div className="text-xs text-slate-600">{plan.credits} Contact Credits</div>
                  <button
                    type="button"
                    onClick={() => {
                      setCreditBalance((c) => c + plan.credits);
                      setDemoNotice(
                        `DEMO PREVIEW: Simulated adding ${plan.credits} credits (${plan.name}). No real payment or billing occurred.`
                      );
                    }}
                    className="mt-3 w-full rounded-lg bg-indigo-700 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                  >
                    Simulate Pack (Demo)
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">Credit Ledger (Demo)</h3>
            <div className="mt-3 space-y-2 text-xs">
              {DEMO_BUYER_STATE.creditLedger.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <span className="font-semibold text-slate-900">{tx.reason}</span>
                    <span className="ml-2 text-slate-400">{tx.date}</span>
                  </div>
                  <span className={`font-mono font-bold ${tx.delta > 0 ? "text-emerald-700" : "text-slate-700"}`}>
                    {tx.delta > 0 ? `+${tx.delta}` : tx.delta} (Bal: {tx.balance})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "visits" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Visits &amp; Appointments</h2>
          {DEMO_BUYER_STATE.visits.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
              <div>
                <div className="text-sm font-bold text-slate-900">{v.title}</div>
                <div className="text-slate-600">{v.date} · {v.slot} · {v.type.replaceAll("_", " ")}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDemoNotice(`DEMO PREVIEW: Reschedule requested for ${v.listingRef}. No real booking changed.`)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reschedule
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "offers" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Offers &amp; Rental Applications</h2>
          {DEMO_BUYER_STATE.offers.map((o) => (
            <div key={o.id} className="rounded-xl border border-slate-200 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500">{o.listingRef}</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">{o.status}</span>
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">{o.title}</div>
              <div className="mt-1 text-slate-700">Proposed Amount: <strong>{formatInr(o.offerAmountInr)}</strong></div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "messages" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Messages &amp; Draft Agreements</h2>
          {DEMO_BUYER_STATE.agreements.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <FileText className="h-4 w-4 text-indigo-700" /> {a.title} ({a.type})
              </div>
              <div className="mt-1 text-slate-600">
                Move-in: {a.moveInDate} · Term: {a.durationMonths} months · Status: {a.status}
              </div>
              <p className="mt-2 text-[11px] text-amber-800">
                Draft prepared only. Not legally executed or registered until signed by all verified parties.
              </p>
            </div>
          ))}
        </div>
      )}

      {activeTab === "profile" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDemoNotice(`DEMO PREVIEW: Profile preferences validated for ${profileName} (${profileCity}).`);
          }}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Profile &amp; Verification</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" /> {DEMO_BUYER_STATE.profile.kycStatus}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Preferred City</label>
              <input
                type="text"
                value={profileCity}
                onChange={(e) => setProfileCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            <UserCheck className="h-3.5 w-3.5" /> Save Profile (Demo)
          </button>
        </form>
      )}
    </PortalShell>
  );
}
