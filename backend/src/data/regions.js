export const COUNTRIES = [
  {
    code: "IN",
    name: "India",
    flag: "🇮🇳",
    dialCode: "+91",
    currencyCode: "INR",
    currencySymbol: "₹",
    cities: [
      { id: "in-bengaluru", name: "Bengaluru", regionLabel: "Karnataka", lat: 12.9716, lng: 77.5946, popular: true },
      { id: "in-mumbai", name: "Mumbai", regionLabel: "Maharashtra", lat: 19.076, lng: 72.8777, popular: true },
      { id: "in-delhi-ncr", name: "Delhi NCR", regionLabel: "Delhi / Gurugram / Noida", lat: 28.6139, lng: 77.209, popular: true },
      { id: "in-hyderabad", name: "Hyderabad", regionLabel: "Telangana", lat: 17.385, lng: 78.4867, popular: true },
      { id: "in-pune", name: "Pune", regionLabel: "Maharashtra", lat: 18.5204, lng: 73.8567 },
      { id: "in-chennai", name: "Chennai", regionLabel: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
      { id: "in-kochi", name: "Kochi", regionLabel: "Kerala", lat: 9.9312, lng: 76.2673 },
    ],
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    flag: "🇦🇪",
    dialCode: "+971",
    currencyCode: "AED",
    currencySymbol: "د.إ",
    cities: [
      { id: "ae-dubai", name: "Dubai", regionLabel: "Dubai Emirate", lat: 25.2048, lng: 55.2708, popular: true },
      { id: "ae-abu-dhabi", name: "Abu Dhabi", regionLabel: "Abu Dhabi Emirate", lat: 24.4539, lng: 54.3773, popular: true },
      { id: "ae-sharjah", name: "Sharjah", regionLabel: "Sharjah Emirate", lat: 25.3463, lng: 55.4209 },
    ],
  },
  {
    code: "US",
    name: "United States",
    flag: "🇺🇸",
    dialCode: "+1",
    currencyCode: "USD",
    currencySymbol: "$",
    cities: [
      { id: "us-new-york", name: "New York", regionLabel: "NY Metro", lat: 40.7128, lng: -74.006, popular: true },
      { id: "us-san-francisco", name: "San Francisco", regionLabel: "Bay Area, CA", lat: 37.7749, lng: -122.4194, popular: true },
      { id: "us-austin", name: "Austin", regionLabel: "Texas", lat: 30.2672, lng: -97.7431, popular: true },
      { id: "us-seattle", name: "Seattle", regionLabel: "Washington", lat: 47.6062, lng: -122.3321 },
      { id: "us-chicago", name: "Chicago", regionLabel: "Illinois", lat: 41.8781, lng: -87.6298 },
    ],
  },
  {
    code: "GB",
    name: "United Kingdom",
    flag: "🇬🇧",
    dialCode: "+44",
    currencyCode: "GBP",
    currencySymbol: "£",
    cities: [
      { id: "gb-london", name: "London", regionLabel: "Greater London", lat: 51.5072, lng: -0.1276, popular: true },
      { id: "gb-manchester", name: "Manchester", regionLabel: "Greater Manchester", lat: 53.4808, lng: -2.2426, popular: true },
      { id: "gb-birmingham", name: "Birmingham", regionLabel: "West Midlands", lat: 52.4862, lng: -1.8904 },
      { id: "gb-edinburgh", name: "Edinburgh", regionLabel: "Scotland", lat: 55.9533, lng: -3.1883 },
    ],
  },
  {
    code: "SG",
    name: "Singapore",
    flag: "🇸🇬",
    dialCode: "+65",
    currencyCode: "SGD",
    currencySymbol: "S$",
    cities: [
      { id: "sg-central", name: "Central Region", regionLabel: "Orchard / Marina Bay", lat: 1.3521, lng: 103.8198, popular: true },
      { id: "sg-east", name: "East & Tampines", regionLabel: "East Region", lat: 1.3496, lng: 103.9568 },
      { id: "sg-west", name: "Jurong & West", regionLabel: "West Region", lat: 1.3329, lng: 103.7436 },
    ],
  },
  {
    code: "CA",
    name: "Canada",
    flag: "🇨🇦",
    dialCode: "+1",
    currencyCode: "CAD",
    currencySymbol: "C$",
    cities: [
      { id: "ca-toronto", name: "Toronto", regionLabel: "Ontario", lat: 43.6532, lng: -79.3832, popular: true },
      { id: "ca-vancouver", name: "Vancouver", regionLabel: "British Columbia", lat: 49.2827, lng: -123.1207, popular: true },
      { id: "ca-montreal", name: "Montreal", regionLabel: "Quebec", lat: 45.5017, lng: -73.5673 },
      { id: "ca-calgary", name: "Calgary", regionLabel: "Alberta", lat: 51.0447, lng: -114.0719 },
    ],
  },
  {
    code: "AU",
    name: "Australia",
    flag: "🇦🇺",
    dialCode: "+61",
    currencyCode: "AUD",
    currencySymbol: "A$",
    cities: [
      { id: "au-sydney", name: "Sydney", regionLabel: "New South Wales", lat: -33.8688, lng: 151.2093, popular: true },
      { id: "au-melbourne", name: "Melbourne", regionLabel: "Victoria", lat: -37.8136, lng: 144.9631, popular: true },
      { id: "au-brisbane", name: "Brisbane", regionLabel: "Queensland", lat: -27.4705, lng: 153.026 },
      { id: "au-perth", name: "Perth", regionLabel: "Western Australia", lat: -31.9523, lng: 115.8613 },
    ],
  },
  {
    code: "DE",
    name: "Germany",
    flag: "🇩🇪",
    dialCode: "+49",
    currencyCode: "EUR",
    currencySymbol: "€",
    cities: [
      { id: "de-berlin", name: "Berlin", regionLabel: "Berlin", lat: 52.52, lng: 13.405, popular: true },
      { id: "de-munich", name: "Munich", regionLabel: "Bavaria", lat: 48.1351, lng: 11.582, popular: true },
      { id: "de-frankfurt", name: "Frankfurt", regionLabel: "Hesse", lat: 50.1109, lng: 8.6821 },
      { id: "de-hamburg", name: "Hamburg", regionLabel: "Hamburg", lat: 53.5511, lng: 9.9937 },
    ],
  },
];

export function resolveRegion(countryCode, cityId) {
  const country = COUNTRIES.find(
    (c) => c.code.toUpperCase() === String(countryCode || "").toUpperCase()
  );
  if (!country) return null;
  const city = country.cities.find((c) => c.id === cityId);
  if (!city) return null;
  return {
    countryCode: country.code,
    countryName: country.name,
    flag: country.flag,
    cityId: city.id,
    cityName: city.name,
    regionLabel: city.regionLabel,
    dialCode: country.dialCode,
    currencyCode: country.currencyCode,
    currencySymbol: country.currencySymbol,
    lat: city.lat,
    lng: city.lng,
  };
}

export function searchRegions(query = "", countryFilter = "") {
  const normalized = query.trim().toLowerCase();
  return COUNTRIES.filter((country) =>
    countryFilter
      ? country.code.toUpperCase() === countryFilter.toUpperCase()
      : true
  )
    .map((country) => {
      const countryMatches =
        !normalized ||
        country.name.toLowerCase().includes(normalized) ||
        country.code.toLowerCase().includes(normalized);
      const cities = country.cities.filter(
        (city) =>
          countryMatches ||
          city.name.toLowerCase().includes(normalized) ||
          city.regionLabel.toLowerCase().includes(normalized)
      );
      return { ...country, cities };
    })
    .filter((country) => country.cities.length > 0);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestRegion(lat, lng) {
  let best = null;
  let bestDist = Infinity;

  for (const country of COUNTRIES) {
    for (const city of country.cities) {
      const dist = haversineKm(lat, lng, city.lat, city.lng);
      if (dist < bestDist) {
        bestDist = dist;
        best = {
          ...resolveRegion(country.code, city.id),
          distanceKm: Math.round(dist * 10) / 10,
        };
      }
    }
  }
  return best;
}
