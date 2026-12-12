import React from "react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-10 text-xs text-slate-600">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <div className="text-sm font-bold text-slate-900">ARISE GLOBAL PROPERTIES</div>
          <p className="mt-1.5 text-slate-500">
            Find · Connect · Move Forward. Verified Indian real-estate marketplace operating exclusively in India (IN) at launch.
          </p>
        </div>

        <div>
          <div className="font-bold uppercase tracking-wider text-slate-800">Explore</div>
          <ul className="mt-2 space-y-1.5">
            <li><Link href="/search" className="hover:text-indigo-700">Property Search</Link></li>
            <li><Link href="/buy" className="hover:text-indigo-700">Buy Properties</Link></li>
            <li><Link href="/rent" className="hover:text-indigo-700">Rent &amp; Lease</Link></li>
            <li><Link href="/residential" className="hover:text-indigo-700">Residential</Link></li>
            <li><Link href="/commercial" className="hover:text-indigo-700">Commercial</Link></li>
            <li><Link href="/cities" className="hover:text-indigo-700">Indian Cities</Link></li>
          </ul>
        </div>

        <div>
          <div className="font-bold uppercase tracking-wider text-slate-800">Role Portals</div>
          <ul className="mt-2 space-y-1.5">
            <li><Link href="/buyer" className="hover:text-indigo-700">Buyer / Tenant Portal</Link></li>
            <li><Link href="/owner" className="hover:text-indigo-700">Seller / Owner Portal</Link></li>
            <li><Link href="/representative" className="hover:text-indigo-700">Representative Portal</Link></li>
            <li><Link href="/staff" className="hover:text-indigo-700">Staff Review Portal</Link></li>
            <li><Link href="/secure-admin-access" className="hover:text-indigo-700">Administrator Portal</Link></li>
            <li><Link href="/secure-super-admin-access" className="hover:text-indigo-700">Super Admin Portal</Link></li>
          </ul>
        </div>

        <div>
          <div className="font-bold uppercase tracking-wider text-slate-800">Company &amp; Support</div>
          <ul className="mt-2 space-y-1.5">
            <li><Link href="/about" className="hover:text-indigo-700">About &amp; Option C Trust</Link></li>
            <li><Link href="/help" className="hover:text-indigo-700">Help &amp; FAQ</Link></li>
            <li><Link href="/contact" className="hover:text-indigo-700">Contact Support</Link></li>
            <li><Link href="/auth/login" className="hover:text-indigo-700">Login / Verification</Link></li>
            <li><Link href="/auth/register" className="hover:text-indigo-700">Create Account</Link></li>
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-8 flex max-w-7xl flex-col items-start justify-between gap-2 border-t border-slate-100 px-4 pt-6 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:px-6">
        <div>© 2026 ARISE GLOBAL PROPERTIES · India Launch (IN — ₹ INR)</div>
        <div>
          Verification indicators reflect reviewed evidence only and do not constitute a legal guarantee of clear title.
        </div>
      </div>
    </footer>
  );
}
