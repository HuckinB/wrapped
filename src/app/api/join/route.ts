import { randomBytes, randomUUID } from "node:crypto";
import type { ResultSetHeader } from "mysql2";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionCookie } from "@/lib/session";
import { HANDLE_RE, RESERVED, getUserByHandle, hashKey } from "@/lib/users";

export const dynamic = "force-dynamic";

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { code?: string; handle?: string; name?: string };
  const code = String(b.code ?? "").trim();
  const handle = String(b.handle ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim().slice(0, 40);
  if (!code) return err("Invite code required");
  if (!HANDLE_RE.test(handle) || RESERVED.has(handle) || /^\d+$/.test(handle)) return err("Handle: 3-24 letters, numbers, - or _");
  if (!name) return err("Name required");
  if (await getUserByHandle(handle)) return err("That handle is taken");

  const id = `u_${randomUUID()}`;
  const [claim] = await db().query<ResultSetHeader>("update invites set used_by = ?, used_at = now() where code = ? and used_by is null", [id, code]);
  if (!claim.affectedRows) return err("Invite is invalid or already used", 403);

  const key = `wk_${randomBytes(24).toString("base64url")}`;
  try {
    await db().query("insert into users (id, handle, name, key_hash) values (?, ?, ?, ?)", [id, handle, name, hashKey(key)]);
  } catch {
    await db().query("update invites set used_by = null, used_at = null where code = ?", [code]);
    return err("That handle is taken");
  }

  const res = NextResponse.json({ key, handle });
  res.cookies.set(sessionCookie(id));
  return res;
}
