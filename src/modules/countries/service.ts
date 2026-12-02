import type { CountryComplianceChecklist, CountryConfig } from "@/types/domain";

export interface ResolvedRegion {
  countryCode: string;
  countryName: string;
  flag: string;
  dialCode: string;
  currencyCode: string;
  currencySymbol: string;
  cityId: string;
  cityName: string;
  regionLabel: string;
  lat: number;
  lng: number;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isCountryPubliclyEnabled(country: CountryConfig): boolean {
  return country.isEnabled === true && country.launchStatus === "ENABLED";
}

export function getEnabledCountries(countries: readonly CountryConfig[]): CountryConfig[] {
  return countries
    .filter(isCountryPubliclyEnabled)
    .map((c) => ({
      ...c,
      cities: c.cities.filter((city) => city.isActive),
    }));
}

export function resolveEnabledRegion(
  countries: readonly CountryConfig[],
  countryCode: string,
  cityId: string
): { ok: true; region: ResolvedRegion } | { ok: false; code: "COUNTRY_DISABLED" | "REGION_NOT_FOUND"; error: string } {
  const targetCode = String(countryCode || "").trim().toUpperCase();
  const country = countries.find((c) => c.code.toUpperCase() === targetCode);

  if (!country) {
    return {
      ok: false,
      code: "REGION_NOT_FOUND",
      error: "Selected country is not available.",
    };
  }

  if (!isCountryPubliclyEnabled(country)) {
    return {
      ok: false,
      code: "COUNTRY_DISABLED",
      error: `${country.name} (${country.code}) is not enabled for launch. Only India (IN) is currently active.`,
    };
  }

  const city = country.cities.find((ct) => ct.id === cityId && ct.isActive);
  if (!city) {
    return {
      ok: false,
      code: "REGION_NOT_FOUND",
      error: "Selected city/region is invalid or inactive.",
    };
  }

  return {
    ok: true,
    region: {
      countryCode: country.code,
      countryName: country.name,
      flag: country.flag,
      dialCode: country.dialCode,
      currencyCode: country.currencyCode,
      currencySymbol: country.currencySymbol,
      cityId: city.id,
      cityName: city.name,
      regionLabel: city.regionLabel,
      lat: city.lat,
      lng: city.lng,
    },
  };
}

export function searchEnabledRegions(
  countries: readonly CountryConfig[],
  query = "",
  countryCode = ""
): CountryConfig[] {
  const enabled = getEnabledCountries(countries);
  const q = String(query || "").trim().toLowerCase();
  const cFilter = String(countryCode || "").trim().toUpperCase();

  return enabled
    .filter((country) => !cFilter || country.code === cFilter)
    .map((country) => {
      if (!q) return country;
      const countryMatch = country.name.toLowerCase().includes(q) || country.code.toLowerCase() === q;
      const matchedCities = country.cities.filter(
        (city) =>
          countryMatch ||
          city.name.toLowerCase().includes(q) ||
          city.regionLabel.toLowerCase().includes(q)
      );
      return { ...country, cities: matchedCities };
    })
    .filter((country) => country.cities.length > 0);
}

export function findNearestEnabledRegion(
  countries: readonly CountryConfig[],
  lat: number,
  lng: number
): (ResolvedRegion & { distanceKm: number }) | null {
  let best: (ResolvedRegion & { distanceKm: number }) | null = null;

  for (const country of getEnabledCountries(countries)) {
    for (const city of country.cities) {
      const distanceKm = Math.round(haversineKm(lat, lng, city.lat, city.lng));
      if (!best || distanceKm < best.distanceKm) {
        best = {
          countryCode: country.code,
          countryName: country.name,
          flag: country.flag,
          dialCode: country.dialCode,
          currencyCode: country.currencyCode,
          currencySymbol: country.currencySymbol,
          cityId: city.id,
          cityName: city.name,
          regionLabel: city.regionLabel,
          lat: city.lat,
          lng: city.lng,
          distanceKm,
        };
      }
    }
  }
  return best;
}

export function isComplianceChecklistComplete(checklist: CountryComplianceChecklist): boolean {
  return (
    checklist.legalFrameworkApproved &&
    checklist.verificationProcessApproved &&
    checklist.identityRulesApproved &&
    checklist.documentRulesApproved &&
    checklist.registryIntegrationsApproved &&
    checklist.addressFormatApproved &&
    checklist.currencyApproved &&
    checklist.paymentProvidersApproved &&
    checklist.taxRulesApproved &&
    checklist.agreementRulesApproved &&
    checklist.privacyRulesApproved &&
    checklist.localSupportReady
  );
}
