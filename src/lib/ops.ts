import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { schema as s } from "@/db";
import { insertAudited, logAudit, updateVersioned, type Conn } from "./data";
import { UserError } from "./format";
import type { Session } from "./session";
import { alokasiFefo } from "./domain";

export async function tanamKeBedeng(
  conn: Conn,
  sess: Session,
  v: {
    bedengId: number;
    varietasId: number;
    peran: "utama" | "sulam" | "selip";
    tanggalTanam: string;
    jumlahTanaman: number | null;
    porsiBedeng: number;
    batchId?: number | null;
  },
) {
  if (v.porsiBedeng <= 0 || v.porsiBedeng > 1) throw new UserError("Porsi bedeng harus di antara 0 dan 1 (mis. 0,5 untuk setengah bedeng).");
  const [b] = await conn.select().from(s.bedeng).where(eq(s.bedeng.id, v.bedengId));
  if (!b || !b.aktif) throw new UserError("Bedeng tidak ditemukan atau nonaktif.");
  if (v.peran === "utama") {
    const aktif = await conn
      .select({ porsi: s.tanam.porsiBedeng })
      .from(s.tanam)
      .where(and(eq(s.tanam.bedengId, v.bedengId), eq(s.tanam.status, "aktif")));
    const terisi = aktif.reduce((a, r) => a + r.porsi, 0);
    if (terisi + v.porsiBedeng > 1.0001) {
      throw new UserError(
        `Bedeng ${b.kode} masih terisi ${Math.round(terisi * 100)}%. Catat bongkar atau tutup siklus tanaman lama dulu sebelum tanam baru.`,
      );
    }
  }
  return insertAudited(conn, sess, s.tanam, "tanam", { ...v, createdBy: sess.uid });
}

export async function catatCekHidup(
  conn: Conn,
  sess: Session,
  v: { tanamId: number; tanggal: string; persenHidup: number | null; tindakan: "lanjut" | "sulam" | "bongkar"; catatan: string | null },
) {
  if (v.persenHidup != null && (v.persenHidup < 0 || v.persenHidup > 100)) throw new UserError("Persen hidup harus 0–100.");
  const [t] = await conn.select().from(s.tanam).where(eq(s.tanam.id, v.tanamId));
  if (!t) throw new UserError("Tanaman tidak ditemukan.");
  if (t.status !== "aktif") throw new UserError("Siklus tanaman ini sudah ditutup.");
  return insertAudited(conn, sess, s.cekHidup, "cek_hidup", { ...v, createdBy: sess.uid });
}

export async function tutupSiklus(
  conn: Conn,
  sess: Session,
  v: { tanamId: number; tanggal: string; alasan: "bongkar" | "panen_habis" | "rusak"; version: number | null },
) {
  const [t] = await conn.select().from(s.tanam).where(eq(s.tanam.id, v.tanamId));
  if (!t) throw new UserError("Tanaman tidak ditemukan.");
  if (t.status !== "aktif") throw new UserError("Siklus ini sudah ditutup.");
  return updateVersioned(conn, sess, s.tanam, "tanam", v.tanamId, v.version, {
    status: "selesai",
    tanggalSelesai: v.tanggal,
    alasanSelesai: v.alasan,
  });
}

/** Bongkar: tutup semua tanaman aktif di bedeng; setelah ini bedeng boleh dipakai rencana baru. */
export async function bongkarBedeng(conn: Conn, sess: Session, bedengId: number, tanggal: string) {
  const aktif = await conn.select().from(s.tanam).where(and(eq(s.tanam.bedengId, bedengId), eq(s.tanam.status, "aktif")));
  if (aktif.length === 0) throw new UserError("Tidak ada tanaman aktif di bedeng ini.");
  for (const t of aktif) {
    await updateVersioned(conn, sess, s.tanam, "tanam", t.id, null, { status: "selesai", tanggalSelesai: tanggal, alasanSelesai: "bongkar" });
  }
  await logAudit(conn, sess, "bongkar", "bedeng", bedengId, null, { tanggal, tanam: aktif.map((t) => t.id) });
  return aktif.length;
}

export async function catatPanen(
  conn: Conn,
  sess: Session,
  v: { tanggal: string; bedengId: number; tanamId: number | null; varietasId: number | null; beratKg: number | null; catatan: string | null; laporanId?: number | null },
) {
  let varietasId = v.varietasId;
  let tanamId = v.tanamId;
  if (tanamId) {
    const [t] = await conn.select().from(s.tanam).where(eq(s.tanam.id, tanamId));
    if (!t || t.bedengId !== v.bedengId) throw new UserError("Tanaman tidak ada di bedeng ini.");
    varietasId = t.varietasId;
  } else {
    // Ambil tanaman utama aktif di bedeng bila tidak dipilih.
    const aktif = await conn.select().from(s.tanam).where(and(eq(s.tanam.bedengId, v.bedengId), eq(s.tanam.status, "aktif")));
    const cocok = aktif.filter((t) => (varietasId ? t.varietasId === varietasId : true));
    if (cocok.length === 1) {
      tanamId = cocok[0].id;
      varietasId = cocok[0].varietasId;
    }
  }
  if (!varietasId) throw new UserError("Pilih tanaman/varietas yang dipanen.");
  if (v.beratKg != null && v.beratKg < 0) throw new UserError("Berat tidak boleh negatif.");
  return insertAudited(conn, sess, s.panen, "panen", {
    tanggal: v.tanggal,
    bedengId: v.bedengId,
    tanamId,
    varietasId,
    beratKg: v.beratKg,
    catatan: v.catatan,
    laporanId: v.laporanId ?? null,
    createdBy: sess.uid,
  });
}

const UPLOAD_DIR = () => path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "storage/uploads");
const MIME_OK = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export async function simpanFoto(conn: Conn, sess: Session, files: File[], link: { panenId?: number; laporanId?: number }) {
  const out: number[] = [];
  for (const f of files) {
    if (!f || f.size === 0) continue;
    if (!MIME_OK.includes(f.type)) throw new UserError("Foto harus berformat JPG, PNG, WEBP, atau HEIC.");
    if (f.size > 12 * 1024 * 1024) throw new UserError("Ukuran foto maksimal 12 MB.");
    const bulan = new Date().toISOString().slice(0, 7);
    const dir = path.join(UPLOAD_DIR(), bulan);
    await mkdir(dir, { recursive: true });
    const ext = f.type.split("/")[1].replace("jpeg", "jpg");
    const rel = path.join(bulan, `${randomUUID()}.${ext}`);
    await writeFile(path.join(UPLOAD_DIR(), rel), Buffer.from(await f.arrayBuffer()));
    const [row] = await conn
      .insert(s.foto)
      .values({ path: rel, mime: f.type, panenId: link.panenId ?? null, laporanId: link.laporanId ?? null, uploadedBy: sess.uid })
      .returning();
    out.push(row.id);
  }
  return out;
}
export const fotoPath = (rel: string) => path.join(UPLOAD_DIR(), rel);

/** Keluarkan benih dari stok dengan urutan FEFO; mencatat mutasi per batch. */
export async function pakaiBenihFefo(
  conn: Conn,
  sess: Session,
  v: { varietasId: number; gram: number; tanggal: string; jenis: "semai" | "tanam" | "mitra"; kebunId?: number | null; rencanaBatchId?: number | null; catatan?: string | null },
) {
  const batches = await conn.select().from(s.benihBatch).where(eq(s.benihBatch.varietasId, v.varietasId));
  if (batches.length === 0) return { alokasi: [], kurangGram: v.gram };
  const mut = await conn
    .select({ batchId: s.benihMutasi.batchId, gram: s.benihMutasi.gram })
    .from(s.benihMutasi)
    .where(inArray(s.benihMutasi.batchId, batches.map((b) => b.id)));
  const stok = new Map<number, number>();
  for (const m of mut) stok.set(m.batchId, (stok.get(m.batchId) ?? 0) + m.gram);
  const res = alokasiFefo(
    batches.map((b) => ({ ...b, stokGram: stok.get(b.id) ?? 0 })),
    v.gram,
  );
  for (const a of res.alokasi) {
    await conn.insert(s.benihMutasi).values({
      batchId: a.batchId,
      tanggal: v.tanggal,
      jenis: v.jenis,
      gram: -a.gram,
      kebunId: v.kebunId ?? null,
      rencanaBatchId: v.rencanaBatchId ?? null,
      catatan: v.catatan ?? null,
      createdBy: sess.uid,
    });
  }
  await logAudit(conn, sess, `benih_${v.jenis}`, "benih_mutasi", null, null, { ...v, alokasi: res.alokasi, kurangGram: res.kurangGram });
  return res;
}
