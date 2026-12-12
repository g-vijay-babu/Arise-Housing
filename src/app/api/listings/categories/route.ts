import { NextResponse } from "next/server";
import { INDIA_PROPERTY_CATEGORIES } from "@/modules/listings/categories";

export async function GET() {
  return NextResponse.json({
    countryCode: "IN",
    categories: INDIA_PROPERTY_CATEGORIES,
  });
}
