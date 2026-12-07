export type OAuthProvider = {
  id: string;
  label: string;
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  pkce: boolean;
  clientId: () => string | undefined;
  clientSecret: () => string | undefined;
  account(token: string): Promise<{ id: string; label: string }>;
};

const github: OAuthProvider = {
  id: "github",
  label: "GitHub",
  authorizeUrl: "https://github.com/login/oauth/authorize",
  tokenUrl: "https://github.com/login/oauth/access_token",
  // "repo" lets the API see commits in private repos (personal and org); read:org lets it see your orgs. Override with GITHUB_OAUTH_SCOPE.
  scope: process.env.GITHUB_OAUTH_SCOPE ?? "read:user repo read:org",
  pkce: false,
  clientId: () => process.env.WRAPPED_GITHUB_CLIENT_ID ?? process.env.GITHUB_CLIENT_ID,
  clientSecret: () => process.env.WRAPPED_GITHUB_CLIENT_SECRET ?? process.env.GITHUB_CLIENT_SECRET,
  async account(token) {
    const res = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "wrapped", Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub /user ${res.status}`);
    const u = (await res.json()) as { login: string };
    return { id: u.login, label: u.login };
  },
};

const spotify: OAuthProvider = {
  id: "spotify",
  label: "Spotify",
  authorizeUrl: "https://accounts.spotify.com/authorize",
  tokenUrl: "https://accounts.spotify.com/api/token",
  scope: "user-read-recently-played user-top-read",
  pkce: true,
  clientId: () => process.env.WRAPPED_SPOTIFY_CLIENT_ID ?? process.env.SPOTIFY_CLIENT_ID,
  clientSecret: () => undefined, // PKCE: no secret needed
  async account(token) {
    const res = await fetch("https://api.spotify.com/v1/me", { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Spotify /me ${res.status}`);
    const u = (await res.json()) as { id: string; display_name?: string };
    return { id: u.id, label: u.display_name || u.id };
  },
};

export const providers: OAuthProvider[] = [github, spotify];
export const getProvider = (id: string) => providers.find((p) => p.id === id);

export const appUrl = () => (process.env.APP_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
export const redirectUri = (p: OAuthProvider) => `${appUrl()}/api/oauth/${p.id}/callback`;

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };

export async function tokenRequest(p: OAuthProvider, params: Record<string, string>): Promise<TokenResponse> {
  const body = new URLSearchParams({ ...params, client_id: p.clientId() ?? "" });
  const secret = p.clientSecret();
  if (secret) body.set("client_secret", secret);
  const res = await fetch(p.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as TokenResponse & { error?: string; error_description?: string };
  if (!res.ok || json.error || !json.access_token)
    throw new Error(json.error_description ?? json.error ?? `${p.label} token request failed (${res.status})`);
  return json;
}
