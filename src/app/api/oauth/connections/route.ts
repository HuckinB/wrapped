import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/session";
import { listConnections } from "@/lib/oauth/connections";
import { providers } from "@/lib/oauth/providers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const uid = await requestUserId(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rows = await listConnections(uid);
  const row = (id: string) => rows.find((r) => r.provider === id);
  const steam = row("steam");
  return NextResponse.json({
    providers: [
      ...providers.map((p) => {
      const c = rows.find((r) => r.provider === p.id);
      return {
        startUrl: `/api/oauth/${p.id}/start`,
        setup: `Set WRAPPED_${p.id.toUpperCase()}_CLIENT_ID in .env`,
        id: p.id,
        label: p.label,
        configured: Boolean(p.clientId()),
        clientHint: p.clientId() ? `…${p.clientId()!.slice(-4)}` : null,
        connected: c ? { account: c.account_label, scope: c.scope, updatedAt: c.updated_at } : null,
      };
      }),
      {
        id: "steam",
        label: "Steam",
        startUrl: "/api/steam/start",
        setup: "Set STEAM_API_KEY in .env",
        configured: Boolean(process.env.STEAM_API_KEY),
        clientHint: null,
        connected: steam ? { account: steam.account_label, scope: null, updatedAt: steam.updated_at } : null,
      },
    ],
  });
}
