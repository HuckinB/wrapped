import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { db } from "./db";

export const OWNER = "me";
export const HANDLE_RE = /^[a-z0-9][a-z0-9_-]{2,23}$/;
export const RESERVED = new Set(["admin", "api", "u", "join", "login", "demo", "me", "static", "_next"]);

export type User = { id: string; handle: string; name: string; isPublic: boolean };
type Row = RowDataPacket & { id: string; handle: string; name: string; is_public: number };

const map = (r: Row | undefined): User | null => (r ? { id: r.id, handle: r.handle, name: r.name, isPublic: Boolean(r.is_public) } : null);

export const hashKey = (k: string) => createHash("sha256").update(k).digest("hex");

export async function getUserById(id: string) {
  const [r] = await db().query<Row[]>("select id, handle, name, is_public from users where id = ?", [id]);
  return map(r[0]);
}
export async function getUserByHandle(handle: string) {
  const [r] = await db().query<Row[]>("select id, handle, name, is_public from users where handle = ?", [handle.toLowerCase()]);
  return map(r[0]);
}
export async function getUserByKey(key: string) {
  const [r] = await db().query<Row[]>("select id, handle, name, is_public from users where key_hash = ?", [hashKey(key)]);
  return map(r[0]);
}

export async function deleteUserData(id: string) {
  for (const t of ["events", "wrapped", "connections"]) await db().query(`delete from ${t} where user_id = ?`, [id]);
}
export async function deleteUser(id: string) {
  await deleteUserData(id);
  await db().query("delete from users where id = ? and id <> ?", [id, OWNER]);
}
