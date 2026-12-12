import React from "react";
import Link from "next/link";
import { Building2, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteNavbar } from "@/components/ui/SiteNavbar";

export function AuthFrame({
  title,
  subtitle,
  activePath,
  children,
}: {
  title: string;
  subtitle: string;
  activePath: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteNavbar activePath={activePath} />

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-start">
        {/* Left Editorial Trust Panel */}
        <aside className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-8 text-white shadow-xl lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Building2 className="h-3.5 w-3.5" /> ARISE GLOBAL PROPERTIES
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-slate-300">{subtitle}</p>

          <div className="mt-8 space-y-4 border-t border-white/10 pt-6 text-xs text-slate-200">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                <strong>India-Only Launch (IN):</strong> Verified Indian phone (+91) and Gmail/Email onboarding.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                <strong>Portal Separation:</strong> Public customer accounts cannot access Admin or Super Admin 2FA portals.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
              <span>
                <strong>Two Dedicated Journeys:</strong> Separate onboarding tailored for Buyers/Tenants vs Property Owners/Landlords.
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-2 border-t border-white/10 pt-5 text-xs">
            <Link href="/auth/login" className="rounded-lg border border-white/20 px-3 py-1.5 hover:bg-white/10">
              Login
            </Link>
            <Link href="/auth/register" className="rounded-lg border border-white/20 px-3 py-1.5 hover:bg-white/10">
              Register
            </Link>
            <Link href="/auth/verify" className="rounded-lg border border-white/20 px-3 py-1.5 hover:bg-white/10">
              OTP Verify
            </Link>
            <Link href="/auth/forgot-password" className="rounded-lg border border-white/20 px-3 py-1.5 hover:bg-white/10">
              Forgot Password
            </Link>
          </div>
        </aside>

        {/* Right Interactive Form Card */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
          {children}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
