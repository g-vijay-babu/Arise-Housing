import { NextResponse, type NextRequest } from "next/server";
import { resolveAuthenticatedContext } from "@/lib/auth/guards";
import { getListingForActor } from "@/lib/store/platform-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const publicCtx = await resolveAuthenticatedContext(req, "PUBLIC");
  const adminCtx = !publicCtx ? await resolveAuthenticatedContext(req, "ADMIN") : null;
  const superCtx = !publicCtx && !adminCtx ? await resolveAuthenticatedContext(req, "SUPER_ADMIN") : null;
  const activeCtx = publicCtx ?? adminCtx ?? superCtx;

  const actor = activeCtx
    ? { userId: activeCtx.user.id, roles: activeCtx.user.roles }
    : null;

  const listing = getListingForActor(id, actor);
  if (!listing) {
    // Return uniform 404 so guessing a private draft/pending ID leaks zero information
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  return NextResponse.json({ listing });
}
