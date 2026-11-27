/** Buat atau reset akun admin: pnpm db:admin <username> <kata-sandi> "Nama Lengkap" */
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { openDb } from "./db";
import * as s from "../src/db/schema";

const [username, password, nama = "Admin IOB"] = process.argv.slice(2);
if (!username || !password || password.length < 10) {
  console.error('Pakai: pnpm db:admin <username> <kata-sandi minimal 10 karakter> "Nama"');
  process.exit(1);
}
const { db, migrate, close } = await openDb();
await migrate();
const passwordHash = await bcrypt.hash(password, 10);
const [ada] = await db.select().from(s.users).where(eq(s.users.username, username.toLowerCase()));
if (ada) {
  await db.update(s.users).set({ passwordHash, role: "admin", aktif: true, nama }).where(eq(s.users.id, ada.id));
  console.log(`Akun ${username} direset menjadi admin.`);
} else {
  await db.insert(s.users).values({ username: username.toLowerCase(), passwordHash, nama, role: "admin" });
  console.log(`Akun admin ${username} dibuat.`);
}
await db.insert(s.auditLog).values({ aksi: "buat_admin_cli", tabel: "users", sesudah: { username } });
await close();
