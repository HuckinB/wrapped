import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { seal } from "@/lib/crypto";
import { appUrl } from "@/lib/oauth/providers";
import { requestUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

// Steam uses OpenID 2.0: it proves a SteamID but gives no token. We only learn the public SteamID.
export async function POST(req: Request) {
  const uid = await requestUserId(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!process.env.STEAM_API_KEY) return NextResponse.json({ error: "Steam is not set up on this server (STEAM_API_KEY)" }, { status: 400 });

  const nonce = randomBytes(16).toString("hex");
  const returnTo = `${appUrl()}/api/steam/callback?s=${nonce}`;
  const url = new URL("https://steamcommunity.com/openid/login");
  url.searchParams.set("openid.ns", "http://specs.openid.net/auth/2.0");
  url.searchParams.set("openid.mode", "checkid_setup");
  url.searchParams.set("openid.return_to", returnTo);
  url.searchParams.set("openid.realm", appUrl());
  url.searchParams.set("openid.identity", "http://specs.openid.net/auth/2.0/identifier_select");
  url.searchParams.set("openid.claimed_id", "http://specs.openid.net/auth/2.0/identifier_select");

  const res = NextResponse.json({ url: url.toString() });
  res.cookies.set("wrapped_steam", seal(JSON.stringify({ uid, nonce, exp: Date.now() + 10 * 60_000 })), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/steam",
    maxAge: 600,
  });
  return res;
}
