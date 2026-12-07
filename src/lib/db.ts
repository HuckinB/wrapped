import mysql, { type Pool } from "mysql2/promise";

const g = globalThis as unknown as { __wrappedPool?: Pool };

export function db(): Pool {
  if (!g.__wrappedPool) {
    const uri = process.env.DATABASE_URL;
    if (!uri) throw new Error("DATABASE_URL is not set");
    g.__wrappedPool = mysql.createPool({ uri, timezone: "Z", charset: "utf8mb4", connectionLimit: 5 });
  }
  return g.__wrappedPool;
}
