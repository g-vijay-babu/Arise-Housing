import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import { getUserNotifications } from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ notifications: getUserNotifications(auth.ctx.user.id) });
}
