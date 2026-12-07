import { NextResponse } from "next/server";
import { sessionCookie } from "@/lib/session";
import { getUserByKey } from "@/lib/users";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { key?: string };
  const user = b.key ? await getUserByKey(String(b.key).trim()) : null;
  if (!user) return NextResponse.json({ error: "Key not recognised" }, { status: 401 });
  const res = NextResponse.json({ handle: user.handle });
  res.cookies.set(sessionCookie(user.id));
  return res;
}
