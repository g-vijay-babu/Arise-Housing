"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building2, ChevronDown, Menu, X } from "lucide-react";

const PUBLIC_LINKS = [
  { href: "/search", label: "Search" },
  { href: "/buy", label: "Buy" },
  { href: "/rent", label: "Rent" },
  { href: "/residential", label: "Residential" },
  { href: "/commercial", label: "Commercial" },
  { href: "/cities", label: "Cities" },
  { href: "/about", label: "About" },
  { href: "/help", label: "Help & FAQ" },
  { href: "/contact", label: "Contact" },
];

const PORTAL_LINKS = [
  { href: "/buyer", label: "Buyer / Tenant Portal" },
  { href: "/owner", label: "Seller / Owner Portal" },
  { href: "/representative", label: "Representative / Broker Portal" },
  { href: "/staff", label: "Staff Document Review Portal" },
  { href: "/secure-admin-access", label: "Administrator Portal (2FA)" },
  { href: "/secure-super-admin-access", label: "Super Admin Portal (2FA)" },
];

export function SiteNavbar({ activePath = "/" }: { activePath?: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [portalsOpen, setPortalsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-800 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide text-slate-900">
              ARISE GLOBAL PROPERTIES
            </div>
            <div className="text-[11px] font-medium text-indigo-700">
              Find · Connect · Move Forward
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {PUBLIC_LINKS.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-indigo-50 text-indigo-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <div className="relative">
            <button
              type="button"
              onClick={() => setPortalsOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Role Portals <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {portalsOpen && (
              <div
                onMouseLeave={() => setPortalsOpen(false)}
                className="absolute right-0 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
              >
                {PORTAL_LINKS.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => setPortalsOpen(false)}
                    className="block rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-800"
                  >
                    {p.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/auth/login"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Login
          </Link>
          <Link
            href="/auth/register"
            className="rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-800"
          >
            Register
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="grid grid-cols-2 gap-1.5">
            {PUBLIC_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            <div className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Role Portals
            </div>
            <div className="grid grid-cols-1 gap-1">
              {PORTAL_LINKS.map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50"
                >
                  {p.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            <Link
              href="/auth/login"
              onClick={() => setMobileOpen(false)}
              className="flex-1 rounded-lg border border-slate-300 py-2 text-center text-xs font-semibold text-slate-800"
            >
              Login
            </Link>
            <Link
              href="/auth/register"
              onClick={() => setMobileOpen(false)}
              className="flex-1 rounded-lg bg-indigo-700 py-2 text-center text-xs font-semibold text-white"
            >
              Register
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
