import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/session";
import { deleteConnection } from "@/lib/oauth/connections";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const uid = await requestUserId(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await deleteConnection(uid, (await params).provider);
  return NextResponse.json({ ok: true });
}
