import { eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import { getDb, schema as s } from "@/db";
import { getSession } from "@/lib/auth";
import { fotoPath } from "@/lib/ops";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const sess = await getSession();
  if (!sess) return new Response("Belum login", { status: 401 });
  const id = Number((await params).id);
  const db = await getDb();
  const [f] = await db.select().from(s.foto).where(eq(s.foto.id, id));
  if (!f) return new Response("Tidak ditemukan", { status: 404 });
  if (sess.role === "mitra") {
    // Mitra hanya boleh melihat foto dari kebunnya sendiri.
    let kebunId: number | null = null;
    if (f.panenId) {
      const [r] = await db.select({ k: s.bedeng.kebunId }).from(s.panen).innerJoin(s.bedeng, eq(s.bedeng.id, s.panen.bedengId)).where(eq(s.panen.id, f.panenId));
      kebunId = r?.k ?? null;
    } else if (f.laporanId) {
      const [r] = await db.select({ k: s.laporanMitra.kebunId }).from(s.laporanMitra).where(eq(s.laporanMitra.id, f.laporanId));
      kebunId = r?.k ?? null;
    }
    if (kebunId !== sess.kebunId) return new Response("Tidak diizinkan", { status: 403 });
  }
  try {
    const buf = await readFile(fotoPath(f.path));
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": f.mime, "Cache-Control": "private, max-age=86400" } });
  } catch {
    return new Response("Berkas foto hilang", { status: 410 });
  }
}
