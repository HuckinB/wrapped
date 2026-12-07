import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/session";
import { seal } from "@/lib/crypto";
import { getProvider, redirectUri } from "@/lib/oauth/providers";

export const dynamic = "force-dynamic";

// POST (header-authenticated) so the secret never goes in a URL. Returns the provider URL to send the browser to.
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const uid = await requestUserId(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { provider } = await params;
  const p = getProvider(provider);
  if (!p) return NextResponse.json({ error: "unknown provider" }, { status: 404 });
  const clientId = p.clientId();
  if (!clientId) return NextResponse.json({ error: `WRAPPED_${p.id.toUpperCase()}_CLIENT_ID is not set` }, { status: 400 });

  const state = randomBytes(16).toString("hex");
  const verifier = randomBytes(32).toString("base64url");

  const url = new URL(p.authorizeUrl);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri(p));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", p.scope);
  url.searchParams.set("state", state);
  if (p.pkce) {
    url.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
    url.searchParams.set("code_challenge_method", "S256");
  }

  const res = NextResponse.json({ url: url.toString() });
  res.cookies.set("wrapped_oauth", seal(JSON.stringify({ uid, state, verifier, provider: p.id, exp: Date.now() + 10 * 60_000 })), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/oauth",
    maxAge: 600,
  });
  return res;
}
