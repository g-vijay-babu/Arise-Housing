import { z } from "zod";
import { getCategoryMeta, isValidPropertyTypeForCategory } from "@/modules/listings/categories";
import type { PropertyCategory } from "@/types/domain";

export const ResidentialDetailsSchema = z.object({
  bhkConfig: z.string().trim().max(24).default("2 BHK"),
  balconies: z.coerce.number().int().min(0).max(10).default(1),
  floorNumber: z.coerce.number().int().min(0).max(150).nullable().default(1),
  totalFloors: z.coerce.number().int().min(1).max(150).nullable().default(4),
  facing: z.string().trim().max(32).default("East"),
  parkingSlots: z.coerce.number().int().min(0).max(20).default(1),
  ageOfProperty: z.string().trim().max(40).default("1-2 Years"),
  preferredTenants: z.string().trim().max(60).default("Family / Working Professionals"),
  reraId: z.string().trim().max(80).default(""),
});

export const CommercialDetailsSchema = z.object({
  carpetAreaSqft: z.coerce.number().int().positive().nullable().default(null),
  superBuiltupSqft: z.coerce.number().int().positive().nullable().default(null),
  workstations: z.coerce.number().int().min(0).max(5000).nullable().default(null),
  cabins: z.coerce.number().int().min(0).max(500).nullable().default(null),
  meetingRooms: z.coerce.number().int().min(0).max(100).nullable().default(null),
  washrooms: z.coerce.number().int().min(0).max(100).default(2),
  pantryAvailable: z.boolean().default(true),
  powerBackupKva: z.coerce.number().min(0).max(10000).nullable().default(null),
  floorNumber: z.coerce.number().int().min(0).max(150).nullable().default(1),
  totalFloors: z.coerce.number().int().min(1).max(150).nullable().default(5),
  fireNoc: z.boolean().default(false),
  occupancyCertificate: z.boolean().default(false),
  lockInMonths: z.coerce.number().int().min(0).max(120).nullable().default(null),
  leaseTermYears: z.coerce.number().int().min(0).max(99).nullable().default(null),
});

export const IndustrialDetailsSchema = z.object({
  plotAreaSqft: z.coerce.number().int().positive().nullable().default(null),
  builtupAreaSqft: z.coerce.number().int().positive().nullable().default(null),
  clearHeightFt: z.coerce.number().positive().max(200).nullable().default(null),
  powerLoadKw: z.coerce.number().min(0).max(100000).nullable().default(null),
  loadingDocks: z.coerce.number().int().min(0).max(200).default(0),
  floorLoadKgSqm: z.coerce.number().int().positive().max(100000).nullable().default(null),
  craneProvision: z.boolean().default(false),
  effluentTreatmentPlant: z.boolean().default(false),
  pollutionBoardNoc: z.boolean().default(false),
  roadWidthFt: z.coerce.number().positive().max(300).nullable().default(null),
  zoningClassification: z.string().trim().max(80).default("Industrial Zone"),
});

export const LandDetailsSchema = z.object({
  plotAreaSqft: z.coerce.number().int().positive().default(1200),
  areaUnit: z.enum(["SQFT", "SQYD", "ACRES", "HECTARES", "GUNTHA", "CENT"]).default("SQFT"),
  dimensionsFt: z.string().trim().max(40).default(""),
  roadWidthFt: z.coerce.number().positive().max(300).nullable().default(null),
  openSides: z.coerce.number().int().min(1).max(4).default(1),
  boundaryWall: z.boolean().default(false),
  landUseZone: z
    .enum(["RESIDENTIAL_ZONE", "COMMERCIAL_ZONE", "INDUSTRIAL_ZONE", "AGRICULTURAL", "MIXED_USE"])
    .default("RESIDENTIAL_ZONE"),
  conversionStatus: z
    .enum(["NA_CONVERTED", "AGRICULTURAL", "IN_PROCESS", "FREEHOLD_URBAN"])
    .default("NA_CONVERTED"),
  fsiFar: z.coerce.number().positive().max(20).nullable().default(null),
  cornerPlot: z.boolean().default(false),
  waterConnection: z.boolean().default(false),
  electricityConnection: z.boolean().default(false),
});

export const CreateListingSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters.").max(140),
  description: z.string().trim().max(3000).optional().default(""),
  highlights: z.array(z.string().trim().min(1).max(80)).max(10).optional().default([]),
  neighborhood: z.string().trim().min(2, "Neighborhood / address is required.").max(120),
  category: z.enum(["RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "LAND"]).default("RESIDENTIAL"),
  propertyTypeCode: z.string().trim().optional(),
  listingType: z.enum(["RENT", "SALE"]),
  price: z.coerce.number().positive("Price must be greater than zero."),
  bedrooms: z.coerce.number().int().min(0).max(20).nullable().optional(),
  bathrooms: z.coerce.number().min(0).max(20).nullable().optional(),
  areaSqft: z.coerce.number().int().min(100, "Area must be at least 100 sq.ft."),
  furnished: z.string().trim().max(60).optional(),
  amenities: z.array(z.string().trim().min(1).max(60)).max(24).optional().default(["Ownership Evidence Pending"]),
  countryCode: z.string().min(2),
  cityId: z.string().min(2),
  submitForVerification: z.boolean().optional().default(false),
  residentialDetails: ResidentialDetailsSchema.nullable().optional(),
  commercialDetails: CommercialDetailsSchema.nullable().optional(),
  industrialDetails: IndustrialDetailsSchema.nullable().optional(),
  landDetails: LandDetailsSchema.nullable().optional(),
});

export const UpdateOwnerListingSchema = z.object({
  title: z.string().trim().min(5).max(140).optional(),
  description: z.string().trim().max(3000).optional(),
  highlights: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  neighborhood: z.string().trim().min(2).max(120).optional(),
  propertyTypeCode: z.string().trim().optional(),
  listingType: z.enum(["RENT", "SALE"]).optional(),
  price: z.coerce.number().positive().optional(),
  bedrooms: z.coerce.number().int().min(0).max(20).nullable().optional(),
  bathrooms: z.coerce.number().min(0).max(20).nullable().optional(),
  areaSqft: z.coerce.number().int().min(100).optional(),
  furnished: z.string().trim().max(60).optional(),
  amenities: z.array(z.string().trim().min(1).max(60)).max(24).optional(),
  cityId: z.string().min(2).optional(),
  statusAction: z.enum(["SAVE_DRAFT", "SUBMIT_FOR_VERIFICATION", "WITHDRAW"]).optional(),
  residentialDetails: ResidentialDetailsSchema.nullable().optional(),
  commercialDetails: CommercialDetailsSchema.nullable().optional(),
  industrialDetails: IndustrialDetailsSchema.nullable().optional(),
  landDetails: LandDetailsSchema.nullable().optional(),
});

export function normalizeCategoryInput(params: {
  category: PropertyCategory;
  propertyTypeCode?: string;
  bedrooms?: number | null;
  bathrooms?: number | null;
  furnished?: string;
}) {
  const meta = getCategoryMeta(params.category);
  const resolvedType =
    params.propertyTypeCode && isValidPropertyTypeForCategory(params.category, params.propertyTypeCode)
      ? params.propertyTypeCode
      : meta.defaultPropertyTypeCode;

  const defaultFurnishedByCat: Record<PropertyCategory, string> = {
    RESIDENTIAL: "Semi-Furnished",
    COMMERCIAL: "Warm Shell",
    INDUSTRIAL: "PEB Industrial Shell",
    LAND: "Freehold Plot",
  };

  return {
    propertyTypeCode: resolvedType,
    bedrooms: params.category === "RESIDENTIAL" ? (params.bedrooms ?? 2) : null,
    bathrooms: params.category === "LAND" ? null : (params.bathrooms ?? 2),
    furnished: params.furnished || defaultFurnishedByCat[params.category],
  };
}
