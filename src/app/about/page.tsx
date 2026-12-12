import Link from "next/link";
import { Building2, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteNavbar } from "@/components/ui/SiteNavbar";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteNavbar activePath="/about" />

      <section className="border-b border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-14 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Building2 className="h-3.5 w-3.5" /> ARISE GLOBAL PROPERTIES
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
            Verification-First Real Estate for India.
          </h1>
          <p className="mt-4 max-w-3xl text-sm text-slate-300 sm:text-base">
            We separate public discovery from private verification. Every listing passes through our Option C publication gate before appearing in public search.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              icon: Lock,
              title: "Option C Privacy Gate",
              body: "New listings begin as private drafts. Unauthenticated users and guessed URLs receive uniform 404 responses until independent approval.",
            },
            {
              icon: CheckCircle2,
              title: "3-Tier Verification Indicators",
              body: "We display separate Identity, Document Authenticity, and Ownership Authority indicators rather than a vague blanket guarantee.",
            },
            {
              icon: ShieldCheck,
              title: "India-Only Launch Governance",
              body: "At launch, only India (IN — ₹ INR) is enabled. International expansion requires 12-point legal, tax, and compliance sign-off by the Super Admin.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">{card.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.body}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Explore Role Workspaces</h2>
          <p className="mt-1 text-xs text-slate-600">
            Jump directly into any role-specific portal or browse verified Indian properties.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/search" className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800">
              Browse Properties
            </Link>
            <Link href="/buyer" className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
              Buyer / Tenant Portal
            </Link>
            <Link href="/owner" className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
              Owner Dashboard
            </Link>
            <Link href="/help" className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
              Help &amp; FAQ
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
