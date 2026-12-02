import { NextResponse, type NextRequest } from "next/server";
import { requirePublicUser } from "@/lib/auth/guards";
import { markUserNotificationsRead } from "@/lib/store/platform-store";

export async function POST(req: NextRequest) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ notifications: markUserNotificationsRead(auth.ctx.user.id) });
}
