import { cookies } from "next/headers";
import { isAuthed } from "./auth";
import { seal, unseal } from "./crypto";
import { OWNER, getUserById } from "./users";

export const SESSION = "wrapped_session";
const DAYS = 90;

export const sessionCookie = (uid: string) => ({
  name: SESSION,
  value: seal(JSON.stringify({ uid, exp: Date.now() + DAYS * 86_400_000 })),
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: DAYS * 86_400,
});

// Signed-in user from the cookie only (server components).
export async function sessionUserId(): Promise<string | null> {
  const v = (await cookies()).get(SESSION)?.value;
  if (!v) return null;
  try {
    const s = JSON.parse(unseal(v)) as { uid: string; exp: number };
    if (s.exp < Date.now()) return null;
    return (await getUserById(s.uid)) ? s.uid : null;
  } catch {
    return null;
  }
}

// API auth: the import secret acts as the owner; otherwise the session cookie.
export async function requestUserId(req: Request): Promise<string | null> {
  return isAuthed(req) ? OWNER : sessionUserId();
}
