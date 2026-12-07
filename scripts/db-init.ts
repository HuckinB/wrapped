import "./env";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "../src/lib/db";

async function main() {
  const schema = readFileSync(join(process.cwd(), "db/schema.sql"), "utf8");
  for (const stmt of schema.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) await db().query(stmt);
  await db().query("insert ignore into users (id, handle, name) values ('me', ?, ?)", [
    (process.env.WRAPPED_OWNER_HANDLE ?? "brandon").toLowerCase(),
    process.env.WRAPPED_OWNER_NAME ?? "Brandon",
  ]);
  console.log("schema applied");
  await db().end();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
