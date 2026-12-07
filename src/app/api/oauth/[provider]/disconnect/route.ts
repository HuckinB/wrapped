import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { deleteConnection } from "@/lib/oauth/connections";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  if (!isAuthed(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await deleteConnection("me", (await params).provider);
  return NextResponse.json({ ok: true });
}
