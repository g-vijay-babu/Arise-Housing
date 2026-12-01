import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePublicUser } from "@/lib/auth/guards";
import {
  addListingMessageForUser,
  getListingForActor,
  getListingMessagesForUser,
} from "@/lib/store/platform-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to view messages." }, { status: 401 });
  }
  const { id } = await context.params;
  const messages = getListingMessagesForUser(auth.ctx.user.id, id);
  return NextResponse.json({ messages });
}

const MessageSchema = z.object({
  text: z.string().trim().min(1, "Message cannot be empty.").max(1000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePublicUser(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Please log in to send messages." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = MessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const listing = getListingForActor(id, {
    userId: auth.ctx.user.id,
    roles: auth.ctx.user.roles,
  });
  if (!listing || listing.status !== "PUBLISHED") {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const outcome = addListingMessageForUser(auth.ctx.user.id, id, parsed.data.text, listing);
  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json({ messages: outcome.messages }, { status: 201 });
}
