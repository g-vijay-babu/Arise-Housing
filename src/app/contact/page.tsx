"use client";

import React, { useState } from "react";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteNavbar } from "@/components/ui/SiteNavbar";

export default function ContactPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Property Verification");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (message.trim().length < 10) {
      setError("Please enter a message of at least 10 characters.");
      return;
    }
    setDemoNotice(
      `DEMO PREVIEW: Form validated for ${fullName} (${topic}). No real support ticket was created or emailed.`
    );
    setMessage("");
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteNavbar activePath="/contact" />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Contact &amp; Support</h1>
          <p className="mt-1 text-sm text-slate-600">
            Reach our India verification desk, listing support, or compliance team.
          </p>
        </div>

        <DemoBanner actionNotice={demoNotice} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">India Operations Desk</h2>
            <div className="flex items-start gap-3 text-xs text-slate-600">
              <MapPin className="mt-0.5 h-4 w-4 text-indigo-700" />
              <div>
                <div className="font-semibold text-slate-900">Bengaluru Headquarters</div>
                Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <Mail className="h-4 w-4 text-indigo-700" />
              <span>support@ariseproperties.in</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <Phone className="h-4 w-4 text-indigo-700" />
              <span>+91 80 4000 2026 (Mon–Sat, 9:30 AM – 6:30 PM IST)</span>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
          >
            <h2 className="text-base font-bold text-slate-900">Send an Enquiry</h2>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Topic</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option>Property Verification</option>
                <option>Buyer Contact Credits</option>
                <option>Owner / Representative Onboarding</option>
                <option>Report a Listing</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your question or listing reference number..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800"
            >
              <Send className="h-3.5 w-3.5" /> Validate &amp; Preview Enquiry
            </button>
          </form>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
