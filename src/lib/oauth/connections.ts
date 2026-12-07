import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { seal, unseal } from "../crypto";
import { getProvider, tokenRequest } from "./providers";

type Row = RowDataPacket & {
  account_id: string;
  account_label: string;
  access_token: string;
  refresh_token: string | null;
  expires_at: Date | null;
  scope: string | null;
  updated_at: Date;
};

export type Connection = { accountId: string; label: string; token: string };

export async function saveConnection(
  userId: string,
  provider: string,
  c: { accountId: string; label: string; accessToken: string; refreshToken?: string | null; expiresInSec?: number; scope?: string },
) {
  await db().query(
    `insert into connections (user_id, provider, account_id, account_label, access_token, refresh_token, expires_at, scope)
     values (?, ?, ?, ?, ?, ?, ?, ?)
     on duplicate key update account_id = values(account_id), account_label = values(account_label),
       access_token = values(access_token), refresh_token = coalesce(values(refresh_token), refresh_token),
       expires_at = values(expires_at), scope = values(scope)`,
    [
      userId,
      provider,
      c.accountId,
      c.label,
      seal(c.accessToken),
      c.refreshToken ? seal(c.refreshToken) : null,
      c.expiresInSec ? new Date(Date.now() + c.expiresInSec * 1000) : null,
      c.scope ?? null,
    ],
  );
}

// Returns a valid access token, refreshing it first if it is about to expire.
export async function getConnection(userId: string, provider: string): Promise<Connection | null> {
  const [rows] = await db().query<Row[]>("select * from connections where user_id = ? and provider = ?", [userId, provider]);
  const r = rows[0];
  if (!r) return null;

  let token = unseal(r.access_token);
  const expiresAt = r.expires_at ? new Date(r.expires_at).getTime() : null;

  if (expiresAt && expiresAt - Date.now() < 60_000) {
    const p = getProvider(provider);
    if (!p || !r.refresh_token) throw new Error(`${provider} connection expired. Reconnect it on /admin.`);
    try {
      const t = await tokenRequest(p, { grant_type: "refresh_token", refresh_token: unseal(r.refresh_token) });
      token = t.access_token;
      await saveConnection(userId, provider, {
        accountId: r.account_id,
        label: r.account_label,
        accessToken: t.access_token,
        refreshToken: t.refresh_token ?? null, // keep the old one if Spotify doesn't rotate it
        expiresInSec: t.expires_in,
        scope: t.scope ?? r.scope ?? undefined,
      });
    } catch (e) {
      throw new Error(`Could not refresh ${provider}: ${e instanceof Error ? e.message : e}. Reconnect it on /admin.`);
    }
  }
  return { accountId: r.account_id, label: r.account_label, token };
}

export async function deleteConnection(userId: string, provider: string) {
  await db().query("delete from connections where user_id = ? and provider = ?", [userId, provider]);
}

export async function listConnections(userId: string) {
  const [rows] = await db().query<Row[]>(
    "select provider, account_label, scope, updated_at from connections where user_id = ?",
    [userId],
  );
  return rows as unknown as { provider: string; account_label: string; scope: string | null; updated_at: Date }[];
}
