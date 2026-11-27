"use server";
import { and, eq, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as s } from "@/db";
import { requireStaff } from "@/lib/auth";
import { insertAudited, logAudit, runAction, updateVersioned, type ActionState } from "@/lib/data";
import { optNum, optStr, reqInt, reqNum, reqStr, UserError } from "@/lib/format";
import { addDays, mondayOf, today } from "@/lib/dates";
import { hitungRencana, rataRataOrder } from "@/lib/domain";
import { hasilVarietas } from "@/lib/queries";
import { pakaiBenihFefo, tanamKeBedeng } from "@/lib/ops";

export async function simpanPermintaan(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const varietasId = reqInt(fd.get("varietasId"), "Varietas");
    const minggu = mondayOf(reqStr(fd.get("minggu"), "Minggu"));
    const kgOrder = reqNum(fd.get("kgOrder"), "Kg order");
    const ulang = Math.min(26, Math.max(1, Math.round(optNum(fd.get("ulang")) ?? 1)));
    await db.transaction(async (tx) => {
      for (let i = 0; i < ulang; i++) {
        const w = addDays(minggu, i * 7);
        const [ada] = await tx.select().from(s.permintaan).where(and(eq(s.permintaan.varietasId, varietasId), eq(s.permintaan.minggu, w)));
        if (ada) await updateVersioned(tx, sess, s.permintaan, "permintaan", ada.id, null, { kgOrder, catatan: optStr(fd.get("catatan")) });
        else await insertAudited(tx, sess, s.permintaan, "permintaan", { varietasId, minggu: w, kgOrder, catatan: optStr(fd.get("catatan")), createdBy: sess.uid });
      }
    });
    revalidatePath("/permintaan");
    return ulang > 1 ? `Order ${kgOrder} kg/minggu disimpan untuk ${ulang} minggu.` : "Order disimpan.";
  });
}

async function siapkanRencana(fd: FormData) {
  const db = await getDb();
  const varietasId = reqInt(fd.get("varietasId"), "Varietas");
  const [v] = await db.select().from(s.varietas).where(eq(s.varietas.id, varietasId));
  if (!v) throw new UserError("Varietas tidak ditemukan.");
  const metode = String(fd.get("metodeTarget") ?? "avg8") as "avg4" | "avg8" | "avg12" | "manual";
  let target: number | null;
  if (metode === "manual") target = reqNum(fd.get("targetManual"), "Target kg/minggu");
  else {
    const orders = await db.select().from(s.permintaan).where(and(eq(s.permintaan.varietasId, varietasId), gte(s.permintaan.minggu, addDays(today(), -7 * 13))));
    target = rataRataOrder(orders, today(), Number(metode.slice(3)));
    if (target == null) throw new UserError(`Belum ada order ${metode.slice(3)} minggu terakhir untuk varietas ini. Isi target manual.`);
  }
  const h = await hasilVarietas(varietasId);
  const manualHasil = optNum(fd.get("hasilManual"));
  const hasil = manualHasil ?? h.dipakai.nilai;
  if (hasil == null) throw new UserError("Hasil per bedeng belum ada (acuan kosong dan belum ada data timbang). Isi di acuan varietas atau isi manual.");
  const caraSemai = (String(fd.get("caraSemai") ?? v.caraSemai) === "tebar" ? "tebar" : "semai") as "semai" | "tebar";
  const mulaiPanen = mondayOf(reqStr(fd.get("mulaiPanen"), "Minggu mulai panen"));
  const jumlahMinggu = reqInt(fd.get("jumlahMinggu"), "Jumlah minggu");
  if (jumlahMinggu < 1 || jumlahMinggu > 52) throw new UserError("Jumlah minggu 1–52.");
  const hasilR = Math.round(hasil * 1000) / 1000;
  const targetR = Math.round(target * 100) / 100;
  let calc;
  try {
    calc = hitungRencana({ v, mulaiPanen, jumlahMinggu, targetKgMinggu: targetR, hasilPerBedeng: hasilR, caraSemai });
  } catch (e) {
    throw new UserError((e as Error).message);
  }
  return { varietasId, metode, target: targetR, hasil: hasilR, sumberHasil: manualHasil != null ? "manual" : h.dipakai.sumber, caraSemai, mulaiPanen, jumlahMinggu, calc };
}

export async function buatRencana(_: ActionState, fd: FormData) {
  let newId = 0;
  const res = await runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const r = await siapkanRencana(fd);
    await db.transaction(async (tx) => {
      const row = await insertAudited(tx, sess, s.rencanaTanam, "rencana_tanam", {
        varietasId: r.varietasId,
        mulaiPanen: r.mulaiPanen,
        jumlahMinggu: r.jumlahMinggu,
        metodeTarget: r.metode,
        targetKgMinggu: r.target,
        hasilPerBedeng: r.hasil,
        sumberHasil: r.sumberHasil,
        caraSemai: r.caraSemai,
        catatan: optStr(fd.get("catatan")),
        createdBy: sess.uid,
      });
      newId = row.id;
      await tx.insert(s.rencanaBatch).values(r.calc.batches.map((b) => ({ ...b, rencanaId: row.id })));
    });
  });
  if (res?.error) return res;
  redirect(`/rencana/${newId}`);
}

export async function ubahStatusRencana(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const id = reqInt(fd.get("id"), "Rencana");
    const status = String(fd.get("status")) as "draft" | "disetujui" | "selesai" | "batal";
    await db.transaction(async (tx) => {
      await updateVersioned(tx, sess, s.rencanaTanam, "rencana_tanam", id, optNum(fd.get("version")), { status });
      if (status === "batal") await tx.update(s.rencanaBatch).set({ status: "batal" }).where(and(eq(s.rencanaBatch.rencanaId, id), eq(s.rencanaBatch.status, "rencana")));
    });
    revalidatePath(`/rencana/${id}`);
    revalidatePath("/rencana");
    return status === "disetujui" ? "Rencana disetujui; kebutuhan benih masuk proyeksi stok dan daftar semai." : "Status diperbarui.";
  });
}

/** Tandai batch sudah disemai: kurangi stok benih (FEFO). */
export async function tandaiSemai(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const batchId = reqInt(fd.get("batchId"), "Batch");
    const tanggal = reqStr(fd.get("tanggal"), "Tanggal semai");
    let pesan = "Semai dicatat.";
    await db.transaction(async (tx) => {
      const [b] = await tx.select({ b: s.rencanaBatch, r: s.rencanaTanam }).from(s.rencanaBatch).innerJoin(s.rencanaTanam, eq(s.rencanaTanam.id, s.rencanaBatch.rencanaId)).where(eq(s.rencanaBatch.id, batchId));
      if (!b) throw new UserError("Batch tidak ditemukan.");
      if (b.b.status !== "rencana") throw new UserError("Batch ini sudah diproses.");
      const gram = optNum(fd.get("gram")) ?? b.b.benihGram;
      await updateVersioned(tx, sess, s.rencanaBatch, "rencana_batch", batchId, optNum(fd.get("version")), { status: "disemai", tanggalSemai: tanggal });
      if (gram != null && gram > 0) {
        const res = await pakaiBenihFefo(tx, sess, { varietasId: b.r.varietasId, gram, tanggal, jenis: "semai", rencanaBatchId: batchId });
        pesan = `Semai dicatat; benih ${gram} g diambil dari ${res.alokasi.length} batch (FEFO).` + (res.kurangGram > 0 ? ` Stok kurang ${res.kurangGram} g — perbarui stok.` : "");
      } else pesan = "Semai dicatat; pemakaian benih belum tercatat (isi gram).";
    });
    revalidatePath("/semai");
    revalidatePath("/benih");
    return pesan;
  });
}

/** Eksekusi batch: tanam ke bedeng yang dipilih (hanya bedeng kosong / sudah dibongkar). */
export async function tanamBatch(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const batchId = reqInt(fd.get("batchId"), "Batch");
    const tanggal = reqStr(fd.get("tanggal"), "Tanggal tanam");
    const bedengIds = fd.getAll("bedengId").map(Number).filter(Boolean);
    if (bedengIds.length === 0) throw new UserError("Pilih minimal satu bedeng.");
    let pesan = "";
    await db.transaction(async (tx) => {
      const [b] = await tx.select({ b: s.rencanaBatch, r: s.rencanaTanam, v: s.varietas }).from(s.rencanaBatch).innerJoin(s.rencanaTanam, eq(s.rencanaTanam.id, s.rencanaBatch.rencanaId)).innerJoin(s.varietas, eq(s.varietas.id, s.rencanaTanam.varietasId)).where(eq(s.rencanaBatch.id, batchId));
      if (!b) throw new UserError("Batch tidak ditemukan.");
      if (b.b.status === "ditanam" || b.b.status === "batal") throw new UserError("Batch ini sudah ditanam atau dibatalkan.");
      for (const bid of bedengIds) {
        await tanamKeBedeng(tx, sess, { bedengId: bid, varietasId: b.r.varietasId, peran: "utama", tanggalTanam: tanggal, jumlahTanaman: b.v.populasiPerBedeng, porsiBedeng: 1, batchId });
      }
      await updateVersioned(tx, sess, s.rencanaBatch, "rencana_batch", batchId, null, { status: "ditanam" });
      pesan = `${bedengIds.length} bedeng ditanam.`;
      // Tebar langsung: benih keluar saat tanam.
      if (b.r.caraSemai === "tebar" && b.b.benihGram) {
        const gram = (b.b.benihGram / b.b.jumlahBedeng) * bedengIds.length;
        const res = await pakaiBenihFefo(tx, sess, { varietasId: b.r.varietasId, gram: Math.round(gram * 100) / 100, tanggal, jenis: "tanam", rencanaBatchId: batchId });
        pesan += ` Benih ${gram.toFixed(1)} g dikurangi (FEFO).` + (res.kurangGram > 0 ? ` Stok kurang ${res.kurangGram} g.` : "");
      }
      if (bedengIds.length < b.b.jumlahBedeng) pesan += ` Rencana ${b.b.jumlahBedeng} bedeng; kurang ${b.b.jumlahBedeng - bedengIds.length}.`;
      await logAudit(tx, sess, "tanam_batch", "rencana_batch", batchId, null, { bedengIds });
    });
    revalidatePath("/rencana");
    revalidatePath("/semai");
    revalidatePath("/bedeng");
    return pesan;
  });
}
