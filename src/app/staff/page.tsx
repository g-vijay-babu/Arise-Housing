"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, FileSearch, LifeBuoy } from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PortalShell } from "@/components/ui/PortalShell";
import { DEMO_STAFF_STATE } from "@/modules/demo/frontend-demo-data";

export default function StaffPortalPage() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [escalationNote, setEscalationNote] = useState("");

  const tabs = [
    { id: "dashboard", label: "Support & Review Dashboard" },
    { id: "cases", label: "Assigned Cases", badge: DEMO_STAFF_STATE.assignedCases.length },
    { id: "documents", label: "Document Review" },
    { id: "tickets", label: "Support Tickets", badge: DEMO_STAFF_STATE.supportTickets.length },
    { id: "escalation", label: "Escalation & Recommendations" },
  ];

  return (
    <PortalShell
      portalTitle="Staff Operations Portal"
      portalSubtitle={`ARISE GLOBAL PROPERTIES · ${DEMO_STAFF_STATE.officerName}`}
      roleBadge="STAFF / VERIFICATION OFFICER"
      accentClass="bg-amber-600 text-white"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <DemoBanner actionNotice={demoNotice} />

      {activeTab === "dashboard" && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Assigned Cases", value: DEMO_STAFF_STATE.assignedCases.length, icon: ClipboardList },
            { label: "Docs Pending Check", value: 1, icon: FileSearch },
            { label: "Open Support Tickets", value: DEMO_STAFF_STATE.supportTickets.length, icon: LifeBuoy },
            { label: "Legal Escalations", value: 1, icon: AlertTriangle },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{k.label}</span>
                  <Icon className="h-4 w-4 text-amber-600" />
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">{k.value}</div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === "cases" && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Assigned Verification Cases</h2>
          {DEMO_STAFF_STATE.assignedCases.map((c) => (
            <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-500">{c.id} · {c.listingRef}</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">{c.priority} PRIORITY</span>
              </div>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">{c.title}</h3>
              <p className="mt-1 text-xs text-slate-600">Owner: {c.ownerName} · Stage: {c.stage}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === "documents" && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Document Authenticity Checklist</h2>
          {DEMO_STAFF_STATE.assignedCases.map((c) => (
            <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-sm font-bold text-slate-900">{c.listingRef} — {c.title}</div>
              <div className="mt-3 space-y-2 text-xs">
                {c.docsChecklist.map((doc) => (
                  <div key={doc.label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span>{doc.label}</span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${doc.verified ? "text-emerald-700" : "text-amber-700"}`}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> {doc.verified ? "Verified" : "Needs Check"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "tickets" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Customer Support Tickets</h2>
          {DEMO_STAFF_STATE.supportTickets.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
              <div>
                <div className="font-bold text-slate-900">{t.id} · {t.subject}</div>
                <div className="text-slate-600">User: {t.user} · Priority: {t.priority} · Status: {t.status}</div>
              </div>
              <button
                type="button"
                onClick={() => setDemoNotice(`DEMO PREVIEW: Support reply drafted for ticket ${t.id}.`)}
                className="rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white"
              >
                Reply (Demo)
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "escalation" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Escalation &amp; Recommendation</h2>
          <p className="text-xs text-slate-600">
            Verification Officers record findings and recommend approval or escalate complex title/POA cases to Legal Reviewers. Final publication requires Admin approval.
          </p>
          <textarea
            rows={3}
            value={escalationNote}
            onChange={(e) => setEscalationNote(e.target.value)}
            placeholder="Enter verification recommendation or legal escalation summary..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDemoNotice("DEMO PREVIEW: Recommendation 'READY_FOR_ADMIN_APPROVAL' recorded locally.")}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Recommend Approval (Demo)
            </button>
            <button
              type="button"
              onClick={() => setDemoNotice("DEMO PREVIEW: Case escalated to Legal Reviewer queue.")}
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
            >
              Escalate to Legal Reviewer (Demo)
            </button>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
