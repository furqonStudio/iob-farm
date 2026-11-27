/**
 * Isi data CONTOH. Jalankan saat server dev mati (PGlite hanya boleh dibuka satu proses).
 *   pnpm db:seed            → database lokal (PGlite)
 *   pnpm db:seed --force    → kosongkan lalu isi ulang
 *   DATABASE_URL=... pnpm db:seed --demo   → database Postgres uji
 */
import { sql } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { openDb } from "./db";
import { AKUN_DEMO, seedDemo } from "../src/db/demo-seed";


if (process.env.DATABASE_URL && !process.argv.includes("--demo")) {
  console.error(
    "DATABASE_URL terisi: ini kemungkinan database sungguhan. Data contoh berisi akun dengan kata sandi lemah.\n" +
      "Untuk akun admin sungguhan pakai: pnpm db:admin <username> <kata-sandi> \"Nama\"\n" +
      "Jika memang ingin data contoh di database ini, tambahkan --demo.",
  );
  process.exit(1);
}
const { db, migrate, close } = await openDb();
await migrate();

const [{ n }] = (await db.execute(sql`select count(*)::int as n from users`)).rows as { n: number }[];
if (n > 0 && !process.argv.includes("--force")) {
  console.log("Database sudah berisi data. Jalankan dengan --force untuk mengosongkan dan mengisi ulang.");
  await close();
  process.exit(0);
}
if (n > 0) {
  await db.execute(sql`truncate audit_log, laporan_mitra, benih_mutasi, benih_batch, foto, penerimaan, panen, cek_hidup, tanam, rencana_batch, rencana_tanam, permintaan, bedeng, varietas, komoditas, users, kebun restart identity cascade`);
}

const uploadDir = path.resolve(process.env.UPLOAD_DIR ?? "storage/uploads");
const hasil = await seedDemo(db, async (rel, body) => {
  await mkdir(path.dirname(path.join(uploadDir, rel)), { recursive: true });
  await writeFile(path.join(uploadDir, rel), body);
});
console.log(`Data contoh dimuat: ${hasil.bedeng} bedeng, ${hasil.panen} panen.`);
console.log(`Login: ${AKUN_DEMO}`);
await close();
