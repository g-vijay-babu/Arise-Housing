import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import { addContactCredits } from "@/lib/store/platform-store";
import { CREDIT_PLANS } from "@/modules/credits/plans";

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to add contact credits." }, { status: 401 });
  }

  const allowDemo =
    process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_PAYMENTS === "true";
  if (!allowDemo) {
    return NextResponse.json(
      {
        error: "Live payment gateway is not connected yet. Set ALLOW_DEMO_PAYMENTS=true for testing.",
      },
      { status: 501 }
    );
  }

  const body = await req.json().catch(() => null);
  const planId = String(body?.planId || "");
  const plan = CREDIT_PLANS.find((p) => p.id === planId);
  if (!plan) {
    return NextResponse.json({ error: "Invalid credit plan selected." }, { status: 400 });
  }

  const user = addContactCredits(auth.ctx.user.id, plan.credits, plan.name);
  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  return NextResponse.json({ user, plan });
}
