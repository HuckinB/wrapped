import "./env";
// usage: npm run import -- <platform|all> [year]
import { importers } from "../src/lib/importers";
import { runImport } from "../src/lib/run-import";
import { db } from "../src/lib/db";

async function main() {
  const [target = "all", yearArg] = process.argv.slice(2);
  const year = Number(yearArg ?? new Date().getFullYear());
  const platforms = target === "all" ? importers.filter((i) => i.run).map((i) => i.platform) : [target];
  let failed = 0;

  await Promise.all(
    platforms.map(async (p) => {
      try {
        console.log(`${p} ${year}:`, await runImport(p, "me", year));
      } catch (e) {
        failed++;
        console.error(`${p} ${year} failed:`, e instanceof Error ? e.message : e);
      }
    }),
  );

  await db().end();
  if (failed) process.exit(1);
}

main();
