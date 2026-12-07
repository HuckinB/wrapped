import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/oauth/providers";

export const dynamic = "force-dynamic";

// Owner only (import secret). Returns a single-use invite link.
export async function POST(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const note = String(((await req.json().catch(() => ({}))) as { note?: string }).note ?? "").slice(0, 200) || null;
  const code = randomBytes(9).toString("base64url");
  await db().query("insert into invites (code, note) values (?, ?)", [code, note]);
  return NextResponse.json({ code, url: `${appUrl()}/join?code=${code}` });
}
