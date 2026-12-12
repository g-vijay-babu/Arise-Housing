import Link from "next/link";
import { ArrowRight, MapPin, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteNavbar } from "@/components/ui/SiteNavbar";
import { getPublicPublishedListings, listAllCountries } from "@/lib/store/platform-store";
import { getEnabledCountries } from "@/modules/countries/service";

export const dynamic = "force-dynamic";

export default function CitiesPage() {
  const countries = getEnabledCountries(listAllCountries());
  const india = countries[0];
  const cities = india?.cities ?? [];
  const published = getPublicPublishedListings({ countryCode: "IN" });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteNavbar activePath="/cities" />

      <section className="border-b border-slate-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" /> India-Only Launch Active (IN)
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Explore Indian Cities &amp; Regional Markets
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Browse verified Residential, Commercial, Industrial, and Land inventories across active Indian metro and growth corridors.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cities.map((city) => {
            const count = published.filter((l) => l.cityId === city.id).length;
            return (
              <Link
                key={city.id}
                href={`/search?cityId=${encodeURIComponent(city.id)}`}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <MapPin className="h-5 w-5" />
                  </div>
                  {city.popular && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      Popular Hub
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-indigo-800">
                  {city.name}
                </h2>
                <p className="text-xs font-medium text-slate-500">{city.regionLabel}, India</p>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="font-semibold text-slate-700">
                    {count} Published {count === 1 ? "Listing" : "Listings"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                    Browse <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
