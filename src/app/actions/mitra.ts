"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as s } from "@/db";
import { requireSession, requireStaff } from "@/lib/auth";
import { insertAudited, runAction, updateVersioned, type ActionState } from "@/lib/data";
import { optNum, optStr, reqInt, reqStr, UserError } from "@/lib/format";
import { bongkarBedeng, catatCekHidup, catatPanen, simpanFoto } from "@/lib/ops";

type Jenis = "cek_hidup" | "panen" | "bongkar" | "kendala" | "permintaan_benih";

/** Mitra mengirim laporan dari ponsel. Masuk antrean, belum masuk rekap sebelum diperiksa tim IOB. */
export async function kirimLaporan(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireSession(["mitra"]);
    if (!sess.kebunId) throw new UserError("Akun Anda belum dikaitkan ke kebun. Hubungi admin IOB.");
    const db = await getDb();
    const jenis = String(fd.get("jenis")) as Jenis;
    if (!["cek_hidup", "panen", "bongkar", "kendala", "permintaan_benih"].includes(jenis)) throw new UserError("Jenis laporan tidak dikenal.");
    const bedengId = optNum(fd.get("bedengId"));
    const tanamId = optNum(fd.get("tanamId"));
    if (bedengId) {
      const [b] = await db.select().from(s.bedeng).where(eq(s.bedeng.id, bedengId));
      if (!b || b.kebunId !== sess.kebunId) throw new UserError("Bedeng ini bukan milik kebun Anda.");
    }
    if (tanamId) {
      const [t] = await db.select().from(s.tanam).where(eq(s.tanam.id, tanamId));
      if (!t || t.bedengId !== bedengId) throw new UserError("Tanaman tidak ada di bedeng tersebut.");
    }
    if (["cek_hidup", "panen", "bongkar"].includes(jenis) && !bedengId) throw new UserError("Pilih bedeng.");
    if (["cek_hidup", "panen"].includes(jenis) && !tanamId) throw new UserError("Pilih tanaman.");
    const data: Record<string, unknown> = { catatan: optStr(fd.get("catatan")) };
    if (jenis === "cek_hidup") {
      data.persenHidup = optNum(fd.get("persenHidup"));
      data.tindakan = String(fd.get("tindakan") ?? "lanjut");
    }
    if (jenis === "panen") data.beratKg = optNum(fd.get("beratKg"));
    if (jenis === "permintaan_benih") {
      data.varietasId = optNum(fd.get("varietasId"));
      data.jumlah = optNum(fd.get("jumlah"));
      data.satuan = String(fd.get("satuan") ?? "gram");
    }
    if (jenis === "kendala" && !data.catatan) throw new UserError("Ceritakan kendalanya.");
    const files = fd.getAll("foto").filter((f): f is File => f instanceof File && f.size > 0);
    if (jenis === "panen" && files.length === 0) throw new UserError("Laporan panen wajib menyertakan foto timbang.");
    await db.transaction(async (tx) => {
      const l = await insertAudited(tx, sess, s.laporanMitra, "laporan_mitra", {
        kebunId: sess.kebunId!,
        jenis,
        bedengId,
        tanamId,
        tanggal: reqStr(fd.get("tanggal"), "Tanggal"),
        data,
        createdBy: sess.uid,
      });
      await simpanFoto(tx, sess, files, { laporanId: l.id });
    });
    revalidatePath("/mitra");
    revalidatePath("/laporan");
    return "Laporan terkirim. Tim IOB akan memeriksanya.";
  });
}

export async function reviewLaporan(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const id = reqInt(fd.get("id"), "Laporan");
    const keputusan = String(fd.get("keputusan"));
    const catatanReview = optStr(fd.get("catatanReview"));
    await db.transaction(async (tx) => {
      const [l] = await tx.select().from(s.laporanMitra).where(eq(s.laporanMitra.id, id));
      if (!l) throw new UserError("Laporan tidak ditemukan.");
      if (l.status !== "menunggu") throw new UserError("Laporan ini sudah diperiksa orang lain.");
      if (keputusan === "tolak") {
        if (!catatanReview) throw new UserError("Tulis alasan penolakan supaya mitra tahu.");
      } else {
        const d = l.data as Record<string, unknown>;
        // Staf boleh mengoreksi angka sebelum disetujui.
        const koreksiKg = optNum(fd.get("beratKg"));
        const koreksiHidup = optNum(fd.get("persenHidup"));
        if (l.jenis === "cek_hidup") {
          await catatCekHidup(tx, sess, {
            tanamId: l.tanamId!,
            tanggal: l.tanggal,
            persenHidup: koreksiHidup ?? (d.persenHidup as number | null) ?? null,
            tindakan: (d.tindakan as "lanjut" | "sulam" | "bongkar") ?? "lanjut",
            catatan: (d.catatan as string | null) ?? null,
          });
        } else if (l.jenis === "panen") {
          const p = await catatPanen(tx, sess, {
            tanggal: l.tanggal,
            bedengId: l.bedengId!,
            tanamId: l.tanamId,
            varietasId: null,
            beratKg: koreksiKg ?? (d.beratKg as number | null) ?? null,
            catatan: (d.catatan as string | null) ?? null,
            laporanId: l.id,
          });
          await tx.update(s.foto).set({ panenId: p.id }).where(and(eq(s.foto.laporanId, l.id)));
        } else if (l.jenis === "bongkar") {
          await bongkarBedeng(tx, sess, l.bedengId!, l.tanggal);
        }
        // kendala & permintaan benih: cukup ditandai disetujui; pengambilan benih dicatat di Stok benih.
      }
      await updateVersioned(tx, sess, s.laporanMitra, "laporan_mitra", id, optNum(fd.get("version")), {
        status: keputusan === "tolak" ? "ditolak" : "disetujui",
        catatanReview,
        reviewedBy: sess.uid,
        reviewedAt: new Date(),
      });
    });
    revalidatePath("/laporan");
    revalidatePath("/panen");
    revalidatePath("/bedeng");
    return keputusan === "tolak" ? "Laporan ditolak." : "Laporan disetujui dan masuk rekap.";
  });
}
