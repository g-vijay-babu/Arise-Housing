import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { activateCountryBySuperAdmin, listAllCountries } from "@/lib/store/platform-store";

const REAUTH_WINDOW_MS = 10 * 60 * 1000;

export async function GET(req: NextRequest) {
  const auth = await requirePrivilegedPortal(req, "SUPER_ADMIN");
  if (!auth.ok) return auth.response;
  return NextResponse.json({ countries: listAllCountries() });
}

const ActivateCountrySchema = z.object({
  countryCode: z.string().length(2),
  checklist: z.object({
    legalFrameworkApproved: z.boolean(),
    verificationProcessApproved: z.boolean(),
    identityRulesApproved: z.boolean(),
    documentRulesApproved: z.boolean(),
    registryIntegrationsApproved: z.boolean(),
    addressFormatApproved: z.boolean(),
    currencyApproved: z.boolean(),
    paymentProvidersApproved: z.boolean(),
    taxRulesApproved: z.boolean(),
    agreementRulesApproved: z.boolean(),
    privacyRulesApproved: z.boolean(),
    localSupportReady: z.boolean(),
  }),
});

export async function POST(req: NextRequest) {
  const auth = await requirePrivilegedPortal(req, "SUPER_ADMIN", {
    requireRecentReauthMs: REAUTH_WINDOW_MS,
  });
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ActivateCountrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid country activation payload." },
      { status: 400 }
    );
  }

  const outcome = activateCountryBySuperAdmin({
    actorUserId: auth.ctx.user.id,
    countryCode: parsed.data.countryCode,
    checklist: parsed.data.checklist,
  });

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }

  return NextResponse.json({ country: outcome.country });
}
