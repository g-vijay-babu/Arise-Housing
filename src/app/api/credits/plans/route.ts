import { NextResponse } from "next/server";
import { CREDIT_PLANS } from "@/modules/credits/plans";

export async function GET() {
  return NextResponse.json({ plans: CREDIT_PLANS, currencyCode: "INR" });
}
