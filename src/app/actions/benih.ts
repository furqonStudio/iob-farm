"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as s } from "@/db";
import { requireStaff } from "@/lib/auth";
import { insertAudited, runAction, type ActionState } from "@/lib/data";
import { optNum, optStr, reqInt, reqNum, reqStr, UserError } from "@/lib/format";
import { keGram } from "@/lib/domain";
import { today } from "@/lib/dates";
import { pakaiBenihFefo } from "@/lib/ops";

export async function tambahBatchBenih(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const varietasId = reqInt(fd.get("varietasId"), "Varietas");
    const [v] = await db.select().from(s.varietas).where(eq(s.varietas.id, varietasId));
    if (!v) throw new UserError("Varietas tidak ditemukan.");
    const satuan = String(fd.get("satuan")) as "butir" | "gram" | "ons" | "paket";
    const jumlah = reqNum(fd.get("jumlah"), "Jumlah");
    const gramPerPaket = optNum(fd.get("gramPerPaket"));
    let gram: number;
    try {
      gram = keGram(satuan, jumlah, v.butirPerGram, gramPerPaket);
    } catch (e) {
      throw new UserError((e as Error).message);
    }
    const saldoAwal = fd.get("saldoAwal") === "on";
    const tanggal = optStr(fd.get("tanggalBeli"));
    await db.transaction(async (tx) => {
      const b = await insertAudited(tx, sess, s.benihBatch, "benih_batch", {
        kode: reqStr(fd.get("kode"), "Kode batch").toUpperCase(),
        varietasId,
        tanggalBeli: tanggal,
        sumber: optStr(fd.get("sumber")),
        kedaluwarsa: optStr(fd.get("kedaluwarsa")),
        satuanAsal: satuan,
        jumlahAsal: jumlah,
        gramPerPaket,
        lokasi: optStr(fd.get("lokasi")),
        catatan: optStr(fd.get("catatan")),
      });
      await tx.insert(s.benihMutasi).values({
        batchId: b.id,
        tanggal: tanggal ?? today(),
        jenis: saldoAwal ? "saldo_awal" : "masuk",
        gram: Math.round(gram * 1000) / 1000,
        catatan: saldoAwal ? "Hitung fisik awal" : null,
        createdBy: sess.uid,
      });
    });
    revalidatePath("/benih");
    return `Batch tersimpan: ${gram.toFixed(2)} g.`;
  });
}

/** Pemakaian/penyesuaian manual. Tanpa batch → otomatis FEFO. */
export async function mutasiBenih(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const jenis = String(fd.get("jenis")) as "mitra" | "penyesuaian" | "rusak" | "semai" | "tanam";
    const tanggal = reqStr(fd.get("tanggal"), "Tanggal");
    const satuan = String(fd.get("satuan") ?? "gram");
    const jumlah = reqNum(fd.get("jumlah"), "Jumlah");
    const batchId = optNum(fd.get("batchId"));
    const varietasId = optNum(fd.get("varietasId"));
    let vId = varietasId;
    if (batchId) {
      const [b] = await db.select().from(s.benihBatch).where(eq(s.benihBatch.id, batchId));
      if (!b) throw new UserError("Batch tidak ditemukan.");
      vId = b.varietasId;
    }
    if (!vId) throw new UserError("Pilih batch atau varietas.");
    const [v] = await db.select().from(s.varietas).where(eq(s.varietas.id, vId));
    let gram: number;
    try {
      gram = keGram(satuan as "butir" | "gram" | "ons", Math.abs(jumlah), v.butirPerGram, null);
    } catch (e) {
      throw new UserError((e as Error).message);
    }
    const kebunId = optNum(fd.get("kebunId"));
    if (jenis === "mitra" && !kebunId) throw new UserError("Pilih mitra yang mengambil benih.");
    const catatan = optStr(fd.get("catatan"));
    let pesan = "Mutasi dicatat.";
    await db.transaction(async (tx) => {
      if (jenis === "penyesuaian") {
        if (!batchId) throw new UserError("Penyesuaian harus memilih batch.");
        await tx.insert(s.benihMutasi).values({ batchId, tanggal, jenis, gram: jumlah < 0 ? -gram : gram, catatan, createdBy: sess.uid });
      } else if (batchId) {
        await tx.insert(s.benihMutasi).values({ batchId, tanggal, jenis, gram: -gram, kebunId, catatan, createdBy: sess.uid });
      } else {
        const r = await pakaiBenihFefo(tx, sess, { varietasId: vId!, gram, tanggal, jenis: jenis as "mitra" | "semai" | "tanam", kebunId, catatan });
        pesan = `Diambil dari ${r.alokasi.length} batch (FEFO).` + (r.kurangGram ? ` Stok kurang ${r.kurangGram} g.` : "");
      }
    });
    revalidatePath("/benih");
    return pesan;
  });
}
