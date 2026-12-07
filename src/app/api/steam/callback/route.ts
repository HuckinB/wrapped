import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { unseal } from "@/lib/crypto";
import { saveConnection } from "@/lib/oauth/connections";
import { appUrl } from "@/lib/oauth/providers";

export const dynamic = "force-dynamic";

const back = (query: string) => {
  const res = NextResponse.redirect(`${appUrl()}/admin?${query}`);
  res.cookies.delete({ name: "wrapped_steam", path: "/api/steam" });
  return res;
};
const fail = (msg: string) => back(`error=${encodeURIComponent(msg)}`);

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;

  let saved: { uid: string; nonce: string; exp: number };
  try {
    saved = JSON.parse(unseal((await cookies()).get("wrapped_steam")?.value ?? ""));
  } catch {
    return fail("Login session missing. Start again from /admin on the same address as APP_URL.");
  }
  if (saved.exp < Date.now() || q.get("s") !== saved.nonce) return fail("Steam sign-in expired. Start again from /admin.");
  if (q.get("openid.mode") !== "id_res") return fail("Steam sign-in was cancelled.");
  if (q.get("openid.op_endpoint") !== "https://steamcommunity.com/openid/login") return fail("Unexpected Steam response.");
  if (q.get("openid.return_to") !== `${appUrl()}/api/steam/callback?s=${saved.nonce}`) return fail("Steam sign-in did not match this site.");

  // Ask Steam to confirm it really signed this response.
  const params = new URLSearchParams();
  for (const [k, v] of q) if (k.startsWith("openid.")) params.set(k, v);
  params.set("openid.mode", "check_authentication");
  const check = await fetch("https://steamcommunity.com/openid/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  }).then((r) => r.text()).catch(() => "");
  if (!/is_valid\s*:\s*true/.test(check)) return fail("Steam could not verify the sign-in.");

  const id = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(q.get("openid.claimed_id") ?? "")?.[1];
  if (!id) return fail("Steam did not return a SteamID.");

  let label = id;
  try {
    const r = await fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${id}`);
    const j = (await r.json()) as { response?: { players?: { personaname?: string }[] } };
    label = j.response?.players?.[0]?.personaname ?? id;
  } catch {}

  await saveConnection(saved.uid, "steam", { accountId: id, label, accessToken: "openid" });
  return back("connected=steam");
}
