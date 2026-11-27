"use server";
import { revalidatePath } from "next/cache";
import { getDb, schema as s } from "@/db";
import { requireStaff } from "@/lib/auth";
import { runAction, insertAudited, updateVersioned, type ActionState } from "@/lib/data";
import { optNum, optStr, reqInt, reqStr, UserError } from "@/lib/format";
import { catatPanen, simpanFoto } from "@/lib/ops";
import { eq } from "drizzle-orm";

export async function simpanPanen(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const files = fd.getAll("foto").filter((f): f is File => f instanceof File && f.size > 0);
    const bedengId = reqInt(fd.get("bedengId"), "Bedeng");
    const p = await db.transaction(async (tx) => {
      const row = await catatPanen(tx, sess, {
        tanggal: reqStr(fd.get("tanggal"), "Tanggal"),
        bedengId,
        tanamId: optNum(fd.get("tanamId")),
        varietasId: null,
        beratKg: optNum(fd.get("beratKg")),
        catatan: optStr(fd.get("catatan")),
      });
      await simpanFoto(tx, sess, files, { panenId: row.id });
      return row;
    });
    revalidatePath("/panen");
    revalidatePath(`/bedeng/${bedengId}`);
    revalidatePath("/penerimaan");
    return `Panen tercatat${p.beratKg == null ? " (berat belum tercatat)" : ""}${files.length ? `, ${files.length} foto` : ""}.`;
  });
}

/** Penerimaan & sortir pascapanen: berat diterima, kg per grade / layak jual, reject + alasan. */
export async function simpanPenerimaan(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const panenId = reqInt(fd.get("panenId"), "Panen");
    const [p] = await db.select().from(s.panen).where(eq(s.panen.id, panenId));
    if (!p) throw new UserError("Panen tidak ditemukan.");
    const grades = fd.getAll("gradeNama").map(String);
    let gradeKg: Record<string, number> | null = null;
    let layak = optNum(fd.get("layakJualKg"));
    if (grades.length) {
      gradeKg = {};
      let total = 0;
      let ada = false;
      for (const g of grades) {
        const v = optNum(fd.get(`grade_${g}`));
        if (v != null) {
          gradeKg[g] = v;
          total += v;
          ada = true;
        }
      }
      layak = ada ? Math.round(total * 1000) / 1000 : null;
    }
    const reject = optNum(fd.get("rejectKg"));
    const alasan = optStr(fd.get("alasanReject"));
    if (reject && reject > 0 && !alasan) throw new UserError("Isi alasan reject agar mitra tahu sebabnya.");
    const diterima = optNum(fd.get("beratDiterimaKg"));
    if (diterima != null && layak != null && reject != null && layak + reject > diterima + 0.05) {
      throw new UserError(`Layak jual + reject (${(layak + reject).toFixed(2)} kg) melebihi berat diterima (${diterima} kg).`);
    }
    const values = {
      panenId,
      tanggal: reqStr(fd.get("tanggal"), "Tanggal terima"),
      beratDiterimaKg: diterima,
      layakJualKg: layak,
      gradeKg,
      rejectKg: reject,
      alasanReject: alasan,
      catatan: optStr(fd.get("catatan")),
      createdBy: sess.uid,
    };
    const id = optNum(fd.get("id"));
    if (id) await updateVersioned(db, sess, s.penerimaan, "penerimaan", id, optNum(fd.get("version")), values);
    else await insertAudited(db, sess, s.penerimaan, "penerimaan", values);
    revalidatePath("/penerimaan");
    revalidatePath("/permintaan");
    return "Hasil penerimaan & sortir tersimpan.";
  });
}
