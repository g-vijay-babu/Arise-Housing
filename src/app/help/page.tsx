"use client";

import React, { useState } from "react";
import Link from "next/link";
import { HelpCircle, Search } from "lucide-react";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteNavbar } from "@/components/ui/SiteNavbar";
import { DEMO_FAQ_ITEMS } from "@/modules/demo/frontend-demo-data";

export default function HelpFaqPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("ALL");

  const filtered = DEMO_FAQ_ITEMS.filter((item) => {
    const matchCat = category === "ALL" || item.category === category;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q || item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteNavbar activePath="/help" />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-700 text-white">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Help Center &amp; FAQ</h1>
            <p className="text-xs text-slate-600">
              Answers on Option C verification, contact credits, owner drafts, and India launch rules.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search help topics..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {["ALL", "VERIFICATION", "BUYER", "OWNER", "CREDITS"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg border px-2.5 py-1.5 ${
                  category === cat
                    ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filtered.map((item) => (
            <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                {item.category}
              </span>
              <h2 className="mt-2 text-base font-bold text-slate-900">{item.question}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.answer}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-xs text-indigo-950">
          Still need help? Visit our{" "}
          <Link href="/contact" className="font-bold underline">
            Contact &amp; Support page
          </Link>
          .
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
