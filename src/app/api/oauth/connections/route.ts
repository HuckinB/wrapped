import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { listConnections } from "@/lib/oauth/connections";
import { providers } from "@/lib/oauth/providers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isAuthed(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rows = await listConnections("me");
  return NextResponse.json({
    providers: providers.map((p) => {
      const c = rows.find((r) => r.provider === p.id);
      return {
        id: p.id,
        label: p.label,
        configured: Boolean(p.clientId()),
        clientHint: p.clientId() ? `…${p.clientId()!.slice(-4)}` : null,
        connected: c ? { account: c.account_label, scope: c.scope, updatedAt: c.updated_at } : null,
      };
    }),
  });
}
