import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { resolveAuthenticatedContext } from "@/lib/auth/guards";
import { attachSessionCookie, signSessionJwt } from "@/lib/auth/session";
import {
  findPublicUserById,
  listAllCountries,
  updateUserPreferences,
} from "@/lib/store/platform-store";
import { resolveEnabledRegion } from "@/modules/countries/service";

export async function GET(req: NextRequest) {
  const ctx = await resolveAuthenticatedContext(req, "PUBLIC");
  if (!ctx) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  const user = findPublicUserById(ctx.user.id);
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user });
}

const PatchProfileSchema = z.object({
  countryCode: z.string().min(2).optional(),
  cityId: z.string().min(2).optional(),
  activeUserType: z.enum(["OWNER", "TENANT_BUYER"]).optional(),
});

export async function PATCH(req: NextRequest) {
  const ctx = await resolveAuthenticatedContext(req, "PUBLIC");
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = PatchProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload." },
      { status: 400 }
    );
  }

  const updates: {
    countryCode?: string;
    countryName?: string;
    cityId?: string;
    cityName?: string;
    activeUserType?: "OWNER" | "TENANT_BUYER";
  } = {};

  if (parsed.data.countryCode || parsed.data.cityId) {
    if (!parsed.data.countryCode || !parsed.data.cityId) {
      return NextResponse.json(
        { error: "Both countryCode and cityId are required." },
        { status: 400 }
      );
    }
    const resolved = resolveEnabledRegion(
      listAllCountries(),
      parsed.data.countryCode,
      parsed.data.cityId
    );
    if (!resolved.ok) {
      return NextResponse.json(
        { error: resolved.error, code: resolved.code },
        { status: resolved.code === "COUNTRY_DISABLED" ? 403 : 400 }
      );
    }
    updates.countryCode = resolved.region.countryCode;
    updates.countryName = resolved.region.countryName;
    updates.cityId = resolved.region.cityId;
    updates.cityName = resolved.region.cityName;
  }

  if (parsed.data.activeUserType) {
    updates.activeUserType = parsed.data.activeUserType;
  }

  const updated = updateUserPreferences(ctx.user.id, updates);
  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const { token, expiresAt } = await signSessionJwt({
    sessionId: ctx.session.id,
    userId: updated.id,
    portalScope: "PUBLIC",
    mfaLevel: ctx.session.mfaLevel,
  });

  const res = NextResponse.json({ user: updated, token, expiresAt });
  attachSessionCookie(res, req, "PUBLIC", token, expiresAt);
  return res;
}
