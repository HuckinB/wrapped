import { timingSafeEqual } from "node:crypto";

export function isAuthed(req: Request) {
  const secret = process.env.IMPORT_SECRET;
  const given = req.headers.get("x-import-secret");
  if (!secret || !given) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
