import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { addDays, mondayOf, today, weekRange } from "./dates";
import {
  hasilAktual,
  jendelaPanen,
  pilihHasil,
  statusBedeng,
  urutFefo,
  type StatusBedeng,
  type TanamInfo,
} from "./domain";

export async function listKebun() {
  const db = await getDb();
  return db.select().from(s.kebun).orderBy(asc(s.kebun.jenis), asc(s.kebun.kode));
}

export async function listVarietas() {
  const db = await getDb();
  return db
    .select({
      v: s.varietas,
      komoditas: s.komoditas.nama,
      pakaiGrade: s.komoditas.pakaiGrade,
      grades: s.komoditas.grades,
    })
    .from(s.varietas)
    .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId))
    .orderBy(asc(s.komoditas.nama), asc(s.varietas.nama));
}
export type VarietasRow = Awaited<ReturnType<typeof listVarietas>>[number];
export const namaVarietas = (r: { komoditas: string; v: { nama: string } }) => `${r.komoditas} · ${r.v.nama}`;

// ---------------- Bedeng ----------------
export type BedengView = {
  id: number;
  kode: string;
  kebunId: number;
  kebunNama: string;
  kebunJenis: "inti" | "mitra";
  version: number;
  status: StatusBedeng;
  alasan: string;
  porsiTerisi: number;
  tanaman: {
    id: number;
    varietasId: number;
    varietas: string;
    peran: string;
    tanggalTanam: string;
    porsi: number;
    jumlahTanaman: number | null;
    mulaiPanen: string | null;
    akhirPanen: string | null;
    persenHidup: number | null;
  }[];
};

export async function listBedeng(opts: { kebunId?: number } = {}): Promise<BedengView[]> {
  const db = await getDb();
  const hariIni = today();
  const bedengRows = await db
    .select({ b: s.bedeng, kebunNama: s.kebun.nama, kebunJenis: s.kebun.jenis })
    .from(s.bedeng)
    .innerJoin(s.kebun, eq(s.kebun.id, s.bedeng.kebunId))
    .where(opts.kebunId ? and(eq(s.bedeng.aktif, true), eq(s.bedeng.kebunId, opts.kebunId)) : eq(s.bedeng.aktif, true))
    .orderBy(asc(s.bedeng.kode));
  const ids = bedengRows.map((r) => r.b.id);
  if (ids.length === 0) return [];

  const tanamRows = await db
    .select({ t: s.tanam, v: s.varietas, komoditas: s.komoditas.nama })
    .from(s.tanam)
    .innerJoin(s.varietas, eq(s.varietas.id, s.tanam.varietasId))
    .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId))
    .where(and(eq(s.tanam.status, "aktif"), inArray(s.tanam.bedengId, ids)));
  const tanamIds = tanamRows.map((r) => r.t.id);

  const cekRows = tanamIds.length
    ? await db
        .select()
        .from(s.cekHidup)
        .where(inArray(s.cekHidup.tanamId, tanamIds))
        .orderBy(desc(s.cekHidup.tanggal), desc(s.cekHidup.id))
    : [];
  const cekTerakhir = new Map<number, (typeof cekRows)[number]>();
  for (const c of cekRows) if (!cekTerakhir.has(c.tanamId)) cekTerakhir.set(c.tanamId, c);

  const panenRows = tanamIds.length
    ? await db
        .select({ tanamId: s.panen.tanamId, terakhir: sql<string>`max(${s.panen.tanggal})` })
        .from(s.panen)
        .where(inArray(s.panen.tanamId, tanamIds))
        .groupBy(s.panen.tanamId)
    : [];
  const panenTerakhir = new Map(panenRows.map((p) => [p.tanamId!, String(p.terakhir)]));

  const byBedeng = new Map<number, typeof tanamRows>();
  for (const r of tanamRows) {
    const arr = byBedeng.get(r.t.bedengId) ?? [];
    arr.push(r);
    byBedeng.set(r.t.bedengId, arr);
  }

  return bedengRows.map(({ b, kebunNama, kebunJenis }) => {
    const list = byBedeng.get(b.id) ?? [];
    const infos: TanamInfo[] = list.map((r) => {
      const c = cekTerakhir.get(r.t.id);
      return {
        tanggalTanam: r.t.tanggalTanam,
        acuan: r.v,
        cekTerakhir: c ? { tanggal: c.tanggal, persenHidup: c.persenHidup, tindakan: c.tindakan } : null,
        panenTerakhir: panenTerakhir.get(r.t.id) ?? null,
      };
    });
    const st = statusBedeng(infos, hariIni);
    return {
      id: b.id,
      kode: b.kode,
      kebunId: b.kebunId,
      kebunNama,
      kebunJenis,
      version: b.version,
      status: st.status,
      alasan: st.alasan,
      porsiTerisi: Math.min(1, list.reduce((a, r) => a + r.t.porsiBedeng, 0)),
      tanaman: list.map((r) => {
        const j = jendelaPanen(r.t.tanggalTanam, r.v);
        return {
          id: r.t.id,
          varietasId: r.v.id,
          varietas: `${r.komoditas} · ${r.v.nama}`,
          peran: r.t.peran,
          tanggalTanam: r.t.tanggalTanam,
          porsi: r.t.porsiBedeng,
          jumlahTanaman: r.t.jumlahTanaman,
          mulaiPanen: j?.mulai ?? null,
          akhirPanen: j?.akhir ?? null,
          persenHidup: cekTerakhir.get(r.t.id)?.persenHidup ?? null,
        };
      }),
    };
  });
}

// ---------------- Hasil per bedeng ----------------
export async function hasilVarietas(varietasId: number) {
  const db = await getDb();
  const [v] = await db.select().from(s.varietas).where(eq(s.varietas.id, varietasId));
  const rows = await db
    .select({ bedengId: s.panen.bedengId, tanggal: s.panen.tanggal, beratKg: s.panen.beratKg })
    .from(s.panen)
    .where(and(eq(s.panen.varietasId, varietasId), gte(s.panen.tanggal, addDays(today(), -84))));
  const aktual = hasilAktual(rows);
  return { acuan: v?.hasilKgPerBedengMinggu ?? null, aktual, dipakai: pilihHasil(v?.hasilKgPerBedengMinggu ?? null, aktual) };
}

// ---------------- Benih ----------------
export async function stokBenih() {
  const db = await getDb();
  const batches = await db
    .select({
      b: s.benihBatch,
      varietas: s.varietas.nama,
      komoditas: s.komoditas.nama,
      butirPerGram: s.varietas.butirPerGram,
      stokGram: sql<number>`coalesce((select sum(m.gram) from benih_mutasi m where m.batch_id = ${s.benihBatch.id}), 0)`.mapWith(Number),
    })
    .from(s.benihBatch)
    .innerJoin(s.varietas, eq(s.varietas.id, s.benihBatch.varietasId))
    .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId));
  const flat = batches.map((r) => ({ ...r.b, varietas: r.varietas, komoditas: r.komoditas, butirPerGram: r.butirPerGram, stokGram: r.stokGram }));
  return urutFefo(flat);
}
export type StokBatch = Awaited<ReturnType<typeof stokBenih>>[number];

/** Kebutuhan benih dari rencana yang disetujui dan belum dieksekusi, per minggu. */
export async function kebutuhanBenihTerjadwal() {
  const db = await getDb();
  return db
    .select({
      batchId: s.rencanaBatch.id,
      rencanaId: s.rencanaTanam.id,
      varietasId: s.rencanaTanam.varietasId,
      caraSemai: s.rencanaTanam.caraSemai,
      tanggalSemai: s.rencanaBatch.tanggalSemai,
      tanggalTanam: s.rencanaBatch.tanggalTanam,
      benihGram: s.rencanaBatch.benihGram,
      benihButir: s.rencanaBatch.benihButir,
    })
    .from(s.rencanaBatch)
    .innerJoin(s.rencanaTanam, eq(s.rencanaTanam.id, s.rencanaBatch.rencanaId))
    .where(and(eq(s.rencanaTanam.status, "disetujui"), eq(s.rencanaBatch.status, "rencana")));
}

export async function proyeksiBenih(jumlahMinggu = 22) {
  const [stok, butuh, vars] = await Promise.all([stokBenih(), kebutuhanBenihTerjadwal(), listVarietas()]);
  const weeks = weekRange(mondayOf(today()), jumlahMinggu);
  const stokVar = new Map<number, number>();
  for (const b of stok) stokVar.set(b.varietasId, (stokVar.get(b.varietasId) ?? 0) + Math.max(0, b.stokGram));
  const relevan = new Set<number>([...stokVar.keys(), ...butuh.map((x) => x.varietasId)]);
  return vars
    .filter((v) => relevan.has(v.v.id))
    .map((v) => {
      const awal = stokVar.get(v.v.id) ?? 0;
      let saldo = awal;
      let kurangMulai: string | null = null;
      let tanpaKonversi = 0;
      const perMinggu = weeks.map((w) => {
        const sampai = addDays(w, 7);
        const pakai = butuh
          .filter((x) => x.varietasId === v.v.id)
          .filter((x) => {
            const tgl = x.caraSemai === "semai" && x.tanggalSemai ? x.tanggalSemai : x.tanggalTanam;
            // Kebutuhan yang tanggalnya sudah lewat tapi belum dieksekusi dihitung di minggu ini.
            return w === weeks[0] ? tgl < sampai : tgl >= w && tgl < sampai;
          });
        let g = 0;
        for (const x of pakai) {
          if (x.benihGram != null) g += x.benihGram;
          else tanpaKonversi++;
        }
        saldo -= g;
        if (saldo < 0 && !kurangMulai) kurangMulai = w;
        return { minggu: w, pakaiGram: g, saldoGram: saldo };
      });
      return { varietasId: v.v.id, nama: namaVarietas(v), butirPerGram: v.v.butirPerGram, stokGram: awal, perMinggu, kurangMulai, tanpaKonversi };
    });
}

// ---------------- Permintaan vs realisasi ----------------
export async function gridPermintaan(mingguLalu = 8, mingguDepan = 8) {
  const db = await getDb();
  const mulai = addDays(mondayOf(today()), -7 * mingguLalu);
  const weeks = weekRange(mulai, mingguLalu + mingguDepan);
  const akhir = addDays(weeks[weeks.length - 1], 7);

  const [vars, orders, realisasiRows, tanamAktif, batchRencana] = await Promise.all([
    listVarietas(),
    db.select().from(s.permintaan).where(gte(s.permintaan.minggu, mulai)),
    db
      .select({
        varietasId: s.panen.varietasId,
        tanggal: s.panen.tanggal,
        layak: s.penerimaan.layakJualKg,
        diterima: s.penerimaan.beratDiterimaKg,
      })
      .from(s.panen)
      .innerJoin(s.penerimaan, eq(s.penerimaan.panenId, s.panen.id))
      .where(gte(s.panen.tanggal, mulai)),
    db
      .select({ t: s.tanam, v: s.varietas })
      .from(s.tanam)
      .innerJoin(s.varietas, eq(s.varietas.id, s.tanam.varietasId))
      .where(eq(s.tanam.status, "aktif")),
    db
      .select({ b: s.rencanaBatch, r: s.rencanaTanam, v: s.varietas })
      .from(s.rencanaBatch)
      .innerJoin(s.rencanaTanam, eq(s.rencanaTanam.id, s.rencanaBatch.rencanaId))
      .innerJoin(s.varietas, eq(s.varietas.id, s.rencanaTanam.varietasId))
      .where(and(eq(s.rencanaTanam.status, "disetujui"), inArray(s.rencanaBatch.status, ["rencana", "disemai"]))),
  ]);

  const hasilCache = new Map<number, number | null>();
  for (const v of vars) {
    const h = await hasilVarietas(v.v.id);
    hasilCache.set(v.v.id, h.dipakai.nilai);
  }

  const kunci = (vid: number, w: string) => `${vid}|${w}`;
  const order = new Map<string, number>();
  for (const o of orders) order.set(kunci(o.varietasId, o.minggu), o.kgOrder);
  const real = new Map<string, number>();
  for (const r of realisasiRows) {
    if (r.layak == null) continue;
    const k = kunci(r.varietasId, mondayOf(r.tanggal));
    real.set(k, (real.get(k) ?? 0) + r.layak);
  }
  // Proyeksi pasokan: tanaman aktif + batch rencana yang disetujui, dalam masa panennya.
  const proyeksi = new Map<string, number>();
  const tambah = (vid: number, mulaiP: string, akhirP: string, kg: number) => {
    for (const w of weeks) {
      if (w >= mondayOf(mulaiP) && w < akhirP) proyeksi.set(kunci(vid, w), (proyeksi.get(kunci(vid, w)) ?? 0) + kg);
    }
  };
  for (const { t, v } of tanamAktif) {
    const j = jendelaPanen(t.tanggalTanam, v);
    const h = hasilCache.get(v.id);
    if (!j || h == null || t.peran === "sulam") continue;
    tambah(v.id, j.mulai, j.akhir, h * t.porsiBedeng);
  }
  for (const { b, r, v } of batchRencana) {
    const akhirP = addDays(b.mulaiPanen, (v.lamaPanenMinggu ?? 1) * 7);
    tambah(r.varietasId, b.mulaiPanen, akhirP, b.jumlahBedeng * r.hasilPerBedeng);
  }

  const mingguIni = mondayOf(today());
  const rows = vars
    .map((v) => {
      const sel = weeks.map((w) => {
        const o = order.get(kunci(v.v.id, w)) ?? null;
        const lalu = w < mingguIni;
        const re = lalu ? (real.get(kunci(v.v.id, w)) ?? null) : null;
        const pr = proyeksi.get(kunci(v.v.id, w)) ?? 0;
        const pembanding = lalu ? re : pr;
        const kurang = o != null && pembanding != null ? Math.max(0, o - pembanding) : null;
        return { minggu: w, order: o, realisasi: re, proyeksi: pr, kurang, lalu };
      });
      return { varietasId: v.v.id, nama: namaVarietas(v), sel };
    })
    .filter((r) => r.sel.some((c) => c.order != null || c.realisasi != null || c.proyeksi > 0));
  return { weeks, rows, mingguIni, akhir };
}

/** Sinkronisasi bulanan: porsi kg order yang terpenuhi oleh realisasi layak jual. */
export async function sinkronisasiBulanan(bulan = 4) {
  const db = await getDb();
  const mulai = addDays(today(), -31 * bulan);
  const [orders, real] = await Promise.all([
    db.select().from(s.permintaan).where(gte(s.permintaan.minggu, mulai)),
    db
      .select({ varietasId: s.panen.varietasId, tanggal: s.panen.tanggal, layak: s.penerimaan.layakJualKg })
      .from(s.panen)
      .innerJoin(s.penerimaan, eq(s.penerimaan.panenId, s.panen.id))
      .where(gte(s.panen.tanggal, mulai)),
  ]);
  const mingguIni = mondayOf(today());
  const r = new Map<string, number>();
  for (const x of real) {
    if (x.layak == null) continue;
    const k = `${x.varietasId}|${mondayOf(x.tanggal)}`;
    r.set(k, (r.get(k) ?? 0) + x.layak);
  }
  const perBulan = new Map<string, { order: number; terpenuhi: number }>();
  for (const o of orders) {
    if (o.minggu >= mingguIni) continue;
    const b = o.minggu.slice(0, 7);
    const cur = perBulan.get(b) ?? { order: 0, terpenuhi: 0 };
    cur.order += o.kgOrder;
    cur.terpenuhi += Math.min(o.kgOrder, r.get(`${o.varietasId}|${o.minggu}`) ?? 0);
    perBulan.set(b, cur);
  }
  return [...perBulan.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bulanKey, v]) => ({ bulan: bulanKey, ...v, persen: v.order > 0 ? v.terpenuhi / v.order : null }));
}

export async function jumlahLaporanMenunggu() {
  const db = await getDb();
  const [r] = await db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(s.laporanMitra).where(eq(s.laporanMitra.status, "menunggu"));
  return r?.n ?? 0;
}

export async function rekapSortir(sejak: string) {
  const db = await getDb();
  return db
    .select({
      kebunId: s.kebun.id,
      kebun: s.kebun.nama,
      jenis: s.kebun.jenis,
      panenKg: sql<number>`sum(${s.panen.beratKg})`.mapWith(Number),
      diterimaKg: sql<number>`sum(${s.penerimaan.beratDiterimaKg})`.mapWith(Number),
      layakKg: sql<number>`sum(${s.penerimaan.layakJualKg})`.mapWith(Number),
      rejectKg: sql<number>`sum(${s.penerimaan.rejectKg})`.mapWith(Number),
      jumlah: sql<number>`count(${s.panen.id})`.mapWith(Number),
      belumSortir: sql<number>`count(${s.panen.id}) - count(${s.penerimaan.id})`.mapWith(Number),
    })
    .from(s.panen)
    .innerJoin(s.bedeng, eq(s.bedeng.id, s.panen.bedengId))
    .innerJoin(s.kebun, eq(s.kebun.id, s.bedeng.kebunId))
    .leftJoin(s.penerimaan, eq(s.penerimaan.panenId, s.panen.id))
    .where(gte(s.panen.tanggal, sejak))
    .groupBy(s.kebun.id, s.kebun.nama, s.kebun.jenis)
    .orderBy(asc(s.kebun.jenis), asc(s.kebun.nama));
}
