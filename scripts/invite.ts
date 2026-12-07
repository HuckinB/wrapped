import "./env";
// usage: npm run invite -- "optional note"
import { randomBytes } from "node:crypto";
import { db } from "../src/lib/db";

async function main() {
  const code = randomBytes(9).toString("base64url");
  await db().query("insert into invites (code, note) values (?, ?)", [code, process.argv[2] ?? null]);
  console.log(`${(process.env.APP_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "")}/join?code=${code}`);
  await db().end();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
