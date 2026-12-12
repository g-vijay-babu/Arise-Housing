"use client";

import React from "react";
import type { PropertyListingRecord } from "@/types/domain";

export function ListingCardSpecChips({ item }: { item: PropertyListingRecord }) {
  const chips: string[] = [];

  if (item.category === "RESIDENTIAL") {
    if (item.residentialDetails?.bhkConfig) chips.push(item.residentialDetails.bhkConfig);
    else if (item.bedrooms != null) chips.push(`${item.bedrooms} BHK`);
    if (item.bathrooms != null) chips.push(`${item.bathrooms} Bath`);
    chips.push(`${item.areaSqft.toLocaleString("en-IN")} sq.ft`);
    chips.push(item.furnished);
    if (item.residentialDetails?.facing) chips.push(`${item.residentialDetails.facing} Facing`);
  } else if (item.category === "COMMERCIAL") {
    chips.push(`${item.areaSqft.toLocaleString("en-IN")} sq.ft`);
    if (item.commercialDetails?.workstations != null) {
      chips.push(`${item.commercialDetails.workstations} Seats`);
    }
    if (item.commercialDetails?.cabins != null) {
      chips.push(`${item.commercialDetails.cabins} Cabins`);
    }
    if (item.commercialDetails?.fireNoc) chips.push("Fire NOC");
    if (item.commercialDetails?.occupancyCertificate) chips.push("OC Ready");
  } else if (item.category === "INDUSTRIAL") {
    chips.push(`${item.areaSqft.toLocaleString("en-IN")} sq.ft`);
    if (item.industrialDetails?.clearHeightFt != null) {
      chips.push(`${item.industrialDetails.clearHeightFt} ft Clear`);
    }
    if (item.industrialDetails?.powerLoadKw != null) {
      chips.push(`${item.industrialDetails.powerLoadKw} kW`);
    }
    if (item.industrialDetails?.loadingDocks) {
      chips.push(`${item.industrialDetails.loadingDocks} Docks`);
    }
    if (item.industrialDetails?.craneProvision) chips.push("Crane Ready");
  } else if (item.category === "LAND") {
    chips.push(`${item.areaSqft.toLocaleString("en-IN")} sq.ft`);
    if (item.landDetails?.dimensionsFt) chips.push(item.landDetails.dimensionsFt);
    if (item.landDetails?.conversionStatus) {
      chips.push(item.landDetails.conversionStatus.replaceAll("_", " "));
    }
    if (item.landDetails?.roadWidthFt != null) chips.push(`${item.landDetails.roadWidthFt} ft Road`);
    if (item.landDetails?.cornerPlot) chips.push("Corner Plot");
  }

  return (
    <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-slate-700">
      {chips.slice(0, 5).map((chip) => (
        <span
          key={chip}
          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium"
        >
          {chip}
        </span>
      ))}
    </div>
  );
}
