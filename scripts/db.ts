import "dotenv/config";
process.env.TZ ??= "Asia/Makassar";
import path from "node:path";
import * as schema from "../src/db/schema";

export async function openDb() {
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const db = drizzle(pool, { schema });
    return { db, migrate: () => migrate(db, { migrationsFolder }), close: () => pool.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite(process.env.PGLITE_DIR ?? path.join(process.cwd(), "storage", "pglite"));
  const db = drizzle(client, { schema });
  return { db, migrate: () => migrate(db, { migrationsFolder }), close: () => client.close() };
}
