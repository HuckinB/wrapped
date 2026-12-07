import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requestUserId, SESSION } from "@/lib/session";
import { OWNER, deleteUser, deleteUserData, getUserById } from "@/lib/users";

export const dynamic = "force-dynamic";

const unauthorized = () => NextResponse.json({ error: "unauthorized" }, { status: 401 });

export async function GET(req: Request) {
  const id = await requestUserId(req);
  const u = id && (await getUserById(id));
  if (!u) return unauthorized();
  return NextResponse.json({ handle: u.handle, name: u.name, isPublic: u.isPublic, isOwner: u.id === OWNER });
}

export async function PATCH(req: Request) {
  const id = await requestUserId(req);
  if (!id) return unauthorized();
  const b = (await req.json().catch(() => ({}))) as { isPublic?: boolean; name?: string };
  if (typeof b.isPublic === "boolean") await db().query("update users set is_public = ? where id = ?", [b.isPublic ? 1 : 0, id]);
  if (typeof b.name === "string" && b.name.trim()) await db().query("update users set name = ? where id = ?", [b.name.trim().slice(0, 40), id]);
  return NextResponse.json({ ok: true });
}

// ?scope=data wipes imported data and connections; ?scope=account also removes the account.
export async function DELETE(req: Request) {
  const id = await requestUserId(req);
  if (!id) return unauthorized();
  const scope = new URL(req.url).searchParams.get("scope");
  if (scope === "account" && id !== OWNER) {
    await deleteUser(id);
    const res = NextResponse.json({ ok: true });
    res.cookies.delete({ name: SESSION, path: "/" });
    return res;
  }
  await deleteUserData(id);
  return NextResponse.json({ ok: true });
}
