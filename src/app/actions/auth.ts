"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, schema as s } from "@/db";
import { COOKIE, sessionSecretMissing, signSession } from "@/lib/session";
import { getSession } from "@/lib/auth";
import { logAudit } from "@/lib/data";

export async function login(_: unknown, fd: FormData): Promise<{ error?: string } | null> {
  if (sessionSecretMissing()) {
    return { error: "Server belum dikonfigurasi: SESSION_SECRET belum diisi (minimal 32 karakter). Hubungi admin." };
  }
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const db = await getDb();
  const [u] = await db.select().from(s.users).where(eq(s.users.username, username));
  if (!u || !u.aktif || !(await bcrypt.compare(password, u.passwordHash))) {
    return { error: "Nama pengguna atau kata sandi salah." };
  }
  const token = await signSession({ uid: u.id, role: u.role, nama: u.nama, kebunId: u.kebunId });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  await logAudit(db, { uid: u.id, role: u.role, nama: u.nama, kebunId: u.kebunId }, "login", "users", u.id, null, null);
  redirect(u.role === "mitra" ? "/mitra" : "/");
}

export async function setujuiPdp() {
  const sess = await getSession();
  if (!sess) redirect("/login");
  const db = await getDb();
  await db.update(s.users).set({ persetujuanPdpAt: new Date() }).where(eq(s.users.id, sess.uid));
  await logAudit(db, sess, "setuju_pdp", "users", sess.uid, null, null);
  redirect(sess.role === "mitra" ? "/mitra" : "/");
}
