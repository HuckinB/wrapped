import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { unseal } from "@/lib/crypto";
import { saveConnection } from "@/lib/oauth/connections";
import { appUrl, getProvider, redirectUri, tokenRequest } from "@/lib/oauth/providers";

export const dynamic = "force-dynamic";

const back = (query: string) => {
  const res = NextResponse.redirect(`${appUrl()}/admin?${query}`);
  res.cookies.delete({ name: "wrapped_oauth", path: "/api/oauth" });
  return res;
};
const fail = (msg: string) => back(`error=${encodeURIComponent(msg)}`);

export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const p = getProvider(provider);
  if (!p) return fail("Unknown provider");

  const url = new URL(req.url);
  if (url.searchParams.get("error")) return fail(`${p.label}: ${url.searchParams.get("error_description") ?? url.searchParams.get("error")}`);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  // The sealed cookie proves an authenticated admin started this flow in this browser.
  let saved: { uid: string; state: string; verifier: string; provider: string; exp: number };
  try {
    saved = JSON.parse(unseal((await cookies()).get("wrapped_oauth")?.value ?? ""));
  } catch {
    return fail("Login session missing. Start again from /admin on the same address as APP_URL.");
  }
  if (!code || !state || saved.state !== state || saved.provider !== p.id || saved.exp < Date.now())
    return fail("State mismatch or expired. Start again from /admin.");

  try {
    const t = await tokenRequest(p, {
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(p),
      ...(p.pkce ? { code_verifier: saved.verifier } : {}),
    });
    const acct = await p.account(t.access_token);
    await saveConnection(saved.uid, p.id, {
      accountId: acct.id,
      label: acct.label,
      accessToken: t.access_token,
      refreshToken: t.refresh_token,
      expiresInSec: t.expires_in,
      scope: t.scope,
    });
    return back(`connected=${p.id}`);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Connection failed");
  }
}
