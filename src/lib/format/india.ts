import type { ListingStatus, PropertyCategory } from "@/types/domain";

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatInrCompact(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2)} L`;
  }
  return formatInr(amount);
}

export const CATEGORY_LABELS: Record<PropertyCategory, string> = {
  RESIDENTIAL: "Residential",
  COMMERCIAL: "Commercial",
  INDUSTRIAL: "Industrial",
  LAND: "Land & Plots",
};

export function getStatusBadgeStyle(status: ListingStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "PUBLISHED":
      return { label: "Published (Live)", className: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    case "VERIFICATION_PENDING":
    case "SUBMITTED":
    case "AUTOMATED_CHECKS_PENDING":
    case "ADMIN_APPROVAL_PENDING":
    case "LEGAL_REVIEW_REQUIRED":
      return {
        label: status.replaceAll("_", " "),
        className: "bg-amber-50 text-amber-900 border-amber-200",
      };
    case "ADDITIONAL_DOCUMENTS_REQUIRED":
      return {
        label: "Docs Requested",
        className: "bg-orange-50 text-orange-900 border-orange-200",
      };
    case "REJECTED":
    case "SUSPENDED":
      return {
        label: status,
        className: "bg-red-50 text-red-800 border-red-200",
      };
    case "WITHDRAWN":
      return {
        label: "Withdrawn",
        className: "bg-slate-100 text-slate-600 border-slate-200",
      };
    default:
      return {
        label: "Private Draft",
        className: "bg-indigo-50 text-indigo-800 border-indigo-200",
      };
  }
}
