import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getSession } from "@/lib/auth";
import { logAudit } from "@/lib/data";
import { EKSPOR, toCsv } from "@/lib/ekspor";

export async function GET(_: Request, { params }: { params: Promise<{ jenis: string }> }) {
  const sess = await getSession();
  if (!sess || sess.role === "mitra") return new Response("Tidak diizinkan", { status: 403 });
  const jenis = (await params).jenis;
  const def = EKSPOR[jenis];
  if (!def) return new Response("Jenis ekspor tidak dikenal", { status: 404 });
  if (def.admin && sess.role !== "admin") return new Response("Khusus admin", { status: 403 });
  const db = await getDb();
  const res = (await db.execute(sql.raw(def.sql))) as unknown as { rows: Record<string, unknown>[] };
  await logAudit(db, sess, "ekspor", jenis, null, null, { baris: res.rows.length });
  const tgl = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(res.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="iob-${jenis}-${tgl}.csv"`,
    },
  });
}
