import type { PropertyCategory } from "@/types/domain";

export interface PropertyTypeOption {
  code: string;
  label: string;
  category: PropertyCategory;
}

export interface CategoryCatalogMeta {
  category: PropertyCategory;
  label: string;
  shortLabel: string;
  description: string;
  defaultPropertyTypeCode: string;
  propertyTypes: PropertyTypeOption[];
}

export const INDIA_PROPERTY_CATEGORIES: CategoryCatalogMeta[] = [
  {
    category: "RESIDENTIAL",
    label: "Residential",
    shortLabel: "Residential",
    description: "Apartments, independent homes, villas, residential plots, and co-living spaces.",
    defaultPropertyTypeCode: "APARTMENT_FLAT",
    propertyTypes: [
      { code: "APARTMENT_FLAT", label: "Apartment / Flat", category: "RESIDENTIAL" },
      { code: "INDEPENDENT_HOUSE", label: "Independent House", category: "RESIDENTIAL" },
      { code: "VILLA", label: "Villa", category: "RESIDENTIAL" },
      { code: "RESIDENTIAL_PLOT", label: "Residential Plot", category: "RESIDENTIAL" },
      { code: "RESIDENTIAL_LAND", label: "Residential Land", category: "RESIDENTIAL" },
      { code: "SHARED_ACCOMMODATION", label: "Shared Accommodation", category: "RESIDENTIAL" },
      { code: "PG_COLIVING", label: "PG / Co-living", category: "RESIDENTIAL" },
    ],
  },
  {
    category: "COMMERCIAL",
    label: "Commercial",
    shortLabel: "Commercial",
    description: "Grade-A offices, retail shops, showrooms, coworking floors, and hospitality assets.",
    defaultPropertyTypeCode: "OFFICE_SPACE",
    propertyTypes: [
      { code: "OFFICE_SPACE", label: "Office Space", category: "COMMERCIAL" },
      { code: "RETAIL_SHOP", label: "Retail Shop", category: "COMMERCIAL" },
      { code: "SHOWROOM", label: "Showroom", category: "COMMERCIAL" },
      { code: "COMMERCIAL_BUILDING", label: "Commercial Building", category: "COMMERCIAL" },
      { code: "COWORKING_SPACE", label: "Coworking Space", category: "COMMERCIAL" },
      { code: "COMMERCIAL_LAND", label: "Commercial Land", category: "COMMERCIAL" },
      { code: "RESTAURANT_HOSPITALITY", label: "Restaurant & Hospitality", category: "COMMERCIAL" },
    ],
  },
  {
    category: "INDUSTRIAL",
    label: "Industrial",
    shortLabel: "Industrial",
    description: "Warehouses, cold storage, factories, manufacturing units, and logistics hubs.",
    defaultPropertyTypeCode: "WAREHOUSE",
    propertyTypes: [
      { code: "WAREHOUSE", label: "Warehouse", category: "INDUSTRIAL" },
      { code: "FACTORY", label: "Factory", category: "INDUSTRIAL" },
      { code: "MANUFACTURING_UNIT", label: "Manufacturing Unit", category: "INDUSTRIAL" },
      { code: "INDUSTRIAL_SHED", label: "Industrial Shed", category: "INDUSTRIAL" },
      { code: "INDUSTRIAL_LAND", label: "Industrial Land", category: "INDUSTRIAL" },
      { code: "LOGISTICS_FACILITY", label: "Logistics & Distribution Facility", category: "INDUSTRIAL" },
    ],
  },
  {
    category: "LAND",
    label: "Land & Plots",
    shortLabel: "Land",
    description: "NA-converted plots, urban freehold land parcels, and agricultural/mixed-use tracts.",
    defaultPropertyTypeCode: "AGRICULTURAL_NON_AGRI_LAND",
    propertyTypes: [
      { code: "AGRICULTURAL_NON_AGRI_LAND", label: "Land / Plot Parcel", category: "LAND" },
      { code: "RESIDENTIAL_PLOT", label: "NA Residential Plot", category: "LAND" },
      { code: "COMMERCIAL_LAND", label: "Commercial Land Parcel", category: "LAND" },
      { code: "INDUSTRIAL_LAND", label: "Industrial Zone Plot", category: "LAND" },
    ],
  },
];

export function getCategoryMeta(category: PropertyCategory): CategoryCatalogMeta {
  return (
    INDIA_PROPERTY_CATEGORIES.find((c) => c.category === category) ??
    INDIA_PROPERTY_CATEGORIES[0]!
  );
}

export function getPropertyTypeLabel(category: PropertyCategory, code: string): string {
  const meta = getCategoryMeta(category);
  const found = meta.propertyTypes.find((t) => t.code === code);
  if (found) return found.label;
  for (const cat of INDIA_PROPERTY_CATEGORIES) {
    const anyMatch = cat.propertyTypes.find((t) => t.code === code);
    if (anyMatch) return anyMatch.label;
  }
  return code.replaceAll("_", " ");
}

export function isValidPropertyTypeForCategory(category: PropertyCategory, code: string): boolean {
  return getCategoryMeta(category).propertyTypes.some((t) => t.code === code);
}
