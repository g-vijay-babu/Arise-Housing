"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Menu, X } from "lucide-react";

export interface PortalTabItem {
  id: string;
  label: string;
  badge?: string | number;
}

export function PortalShell({
  portalTitle,
  portalSubtitle,
  roleBadge,
  accentClass = "bg-indigo-800 text-white",
  dark = false,
  tabs,
  activeTab,
  onSelectTab,
  headerRight,
  children,
}: {
  portalTitle: string;
  portalSubtitle: string;
  roleBadge: string;
  accentClass?: string;
  dark?: boolean;
  tabs: PortalTabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className={`min-h-screen flex flex-col ${dark ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur ${
          dark ? "border-white/10 bg-slate-950/95" : "border-slate-200 bg-white/95"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle portal menu"
              className={`rounded-lg border p-1.5 lg:hidden ${
                dark ? "border-white/15 text-slate-200" : "border-slate-200 text-slate-700"
              }`}
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link
              href="/"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                dark
                  ? "border-white/15 text-slate-300 hover:bg-white/10"
                  : "border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Public Site
            </Link>
            <div className="flex items-center gap-2.5">
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accentClass}`}>
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{portalTitle}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      dark ? "bg-white/10 text-amber-300" : "bg-indigo-50 text-indigo-800"
                    }`}
                  >
                    {roleBadge}
                  </span>
                </div>
                <div className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
                  {portalSubtitle}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">{headerRight}</div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav
            className={`sticky top-20 space-y-1 rounded-2xl border p-2.5 ${
              dark ? "border-white/10 bg-white/5" : "border-slate-200 bg-white shadow-sm"
            }`}
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? dark
                        ? "bg-indigo-600 text-white"
                        : "bg-indigo-700 text-white shadow-sm"
                      : dark
                      ? "text-slate-300 hover:bg-white/10"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-white"
                          : dark
                          ? "bg-white/10 text-slate-300"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-slate-900/60" onClick={() => setSidebarOpen(false)} />
            <div
              className={`relative z-10 w-64 space-y-1 p-4 ${
                dark ? "bg-slate-900 text-white" : "bg-white text-slate-900"
              }`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-200/20 pb-2">
                <span className="text-xs font-bold uppercase tracking-wider">{portalTitle}</span>
                <button type="button" onClick={() => setSidebarOpen(false)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(tab.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                    activeTab === tab.id
                      ? "bg-indigo-700 text-white"
                      : dark
                      ? "text-slate-300 hover:bg-white/10"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && <span className="text-[10px]">{tab.badge}</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1 space-y-6">{children}</main>
      </div>
    </div>
  );
}
