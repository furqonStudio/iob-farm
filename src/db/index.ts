import "server-only";
import * as schema from "./schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import path from "node:path";
import { isDemo } from "@/lib/mode";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

const g = globalThis as unknown as { __iobDb?: Promise<DB> };

async function init(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    return drizzle(new Pool({ connectionString: url, max: 5 }), { schema }) as unknown as DB;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const migrationsFolder = path.join(process.cwd(), "drizzle");

  if (isDemo()) {
    // Mode demo (Vercel tanpa DATABASE_URL): database di memori, diisi data contoh saat server menyala.
    // Semua perubahan hilang ketika server Vercel dimulai ulang.
    const client = new PGlite();
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder });
    const { seedDemo } = await import("./demo-seed");
    const { putFile } = await import("@/lib/storage");
    await seedDemo(db, putFile, { setujuPdp: true });
    return db as unknown as DB;
  }

  // Lokal: Postgres tertanam yang disimpan di disk, migrasi otomatis.
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), "storage", "pglite");
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!g.__iobDb) {
    g.__iobDb = init().catch((e) => {
      g.__iobDb = undefined; // coba lagi pada permintaan berikutnya
      throw e;
    });
  }
  return g.__iobDb;
}

export { schema };
