import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { db } from "@/lib/db";
import { requestUserId } from "@/lib/session";
import { runImport } from "@/lib/run-import";
import type { RowDataPacket } from "mysql2";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const uid = await requestUserId(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { platform } = await params;
  const q = new URL(req.url).searchParams;
  const year = Number(q.get("year") ?? new Date().getFullYear());

  try {
    // Cron (import secret) with ?all=1 refreshes every user; failures are reported per user.
    if (q.get("all") === "1" && isAuthed(req)) {
      const [users] = await db().query<(RowDataPacket & { id: string })[]>("select id from users");
      const out: Record<string, unknown> = {};
      for (const u of users) {
        try {
          out[u.id] = await runImport(platform, u.id, year);
        } catch (e) {
          out[u.id] = { error: e instanceof Error ? e.message : "failed" };
        }
      }
      return NextResponse.json(out);
    }
    return NextResponse.json(await runImport(platform, uid, year));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
