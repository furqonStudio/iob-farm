import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema as s } from "@/db";
import type { Session } from "./session";

export async function requireConsent(sess: Session) {
  const db = await getDb();
  const [u] = await db.select({ at: s.users.persetujuanPdpAt, aktif: s.users.aktif }).from(s.users).where(eq(s.users.id, sess.uid));
  if (!u || !u.aktif) redirect("/login");
  if (!u.at) redirect("/persetujuan");
}
