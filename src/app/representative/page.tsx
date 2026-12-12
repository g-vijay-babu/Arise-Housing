"use client";

import React, { useState } from "react";
import { Calendar, CheckCircle2, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PortalShell } from "@/components/ui/PortalShell";
import { formatInr } from "@/lib/format/india";
import { DEMO_REPRESENTATIVE_STATE } from "@/modules/demo/frontend-demo-data";

export default function RepresentativePortalPage() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const tabs = [
    { id: "dashboard", label: "Broker / Agent Dashboard" },
    { id: "assigned", label: "Assigned Properties", badge: DEMO_REPRESENTATIVE_STATE.assignedProperties.length },
    { id: "authorisations", label: "Authorisation Status" },
    { id: "enquiries", label: "Enquiries & Visits", badge: DEMO_REPRESENTATIVE_STATE.visitsAndEnquiries.length },
    { id: "manage", label: "Scoped Listing Edit" },
  ];

  return (
    <PortalShell
      portalTitle="Representative Portal"
      portalSubtitle={`ARISE GLOBAL PROPERTIES · ${DEMO_REPRESENTATIVE_STATE.profile.name} · RERA: ${DEMO_REPRESENTATIVE_STATE.profile.reraRegNo}`}
      roleBadge="REPRESENTATIVE"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <DemoBanner actionNotice={demoNotice} />

      {activeTab === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Assigned Properties", value: DEMO_REPRESENTATIVE_STATE.assignedProperties.length, icon: UserCheck },
              { label: "Active Authorisations", value: 1, icon: ShieldCheck },
              { label: "Visits & Enquiries", value: DEMO_REPRESENTATIVE_STATE.visitsAndEnquiries.length, icon: Calendar },
              { label: "Revoked / Expired", value: 0, icon: Lock },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{k.label}</span>
                    <Icon className="h-4 w-4 text-indigo-700" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">{k.value}</div>
                </div>
              );
            })}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-sm">
            Representatives can only perform actions explicitly granted per property by the verified Owner (e.g., managing visits or responding to enquiries). Title documents and final sale approvals remain restricted.
          </div>
        </div>
      )}

      {activeTab === "assigned" && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Assigned Properties</h2>
          {DEMO_REPRESENTATIVE_STATE.assignedProperties.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-500">{p.referenceNo} · {p.city}</span>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-800">{p.status}</span>
              </div>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">{p.title}</h3>
              <p className="mt-1 text-xs text-slate-600">
                Owner: {p.ownerName} · Price: <strong>{formatInr(p.priceInr)}</strong>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.permittedScopes.map((sc) => (
                  <span key={sc} className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    {sc}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "authorisations" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Owner-Confirmed Authorisation Status</h2>
          {DEMO_REPRESENTATIVE_STATE.assignedProperties.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
              <div>
                <div className="font-bold text-slate-900">{p.referenceNo} · {p.ownerName}</div>
                <div className="text-slate-600">Scopes: {p.permittedScopes.join(", ")} · Expires: {p.expiresAt}</div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" /> {p.authorisationStatus}
              </span>
            </div>
          ))}
        </div>
      )}

      {activeTab === "enquiries" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Client Enquiries &amp; Visit Coordination</h2>
          {DEMO_REPRESENTATIVE_STATE.visitsAndEnquiries.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
              <div>
                <div className="font-bold text-slate-900">[{item.type}] {item.client} · {item.listingRef}</div>
                <div className="text-slate-600">{item.detail}</div>
              </div>
              <button
                type="button"
                onClick={() => setDemoNotice(`DEMO PREVIEW: Action logged for ${item.client} (${item.listingRef}).`)}
                className="rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white hover:bg-indigo-800"
              >
                Respond (Demo)
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "manage" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Listing Management Within Permitted Scope</h2>
          <p className="text-xs text-slate-600">
            Permitted fields can be updated below; restricted actions (price changes, title withdrawal, or self-approval) are locked.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Visit Notes (Permitted: MANAGE_VISITS)</label>
              <input
                type="text"
                defaultValue="Weekend visits open 10 AM – 5 PM with prior OTP check-in."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400">Asking Price (Locked — Owner Only)</label>
              <input
                type="text"
                disabled
                value="₹2,45,00,000 (Read-Only)"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-500"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDemoNotice("DEMO PREVIEW: Scoped listing visit notes validated. No real listing updated.")}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            Save Scoped Changes (Demo)
          </button>
        </div>
      )}
    </PortalShell>
  );
}
