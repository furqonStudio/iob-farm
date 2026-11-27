/**
 * Data CONTOH untuk mencoba aplikasi. Bukan data asli IOB.
 * Dipakai oleh `pnpm db:seed` dan oleh mode demo (tanpa DATABASE_URL di Vercel).
 * Jangan import modul "server-only" di sini: file ini juga dijalankan lewat tsx.
 */
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { deflateSync } from "node:zlib";
import * as s from "./schema";
import { addDays, mondayOf, toISO } from "../lib/dates";
import { hitungRencana } from "../lib/domain";

type AnyDb = PgDatabase<PgQueryResultHKT, typeof s>;
type SimpanFile = (rel: string, body: Buffer, mime: string) => Promise<void>;

export const AKUN_DEMO = "admin/admin12345 · staf/staf12345 · mitra1/mitra12345";

export async function seedDemo(dbIn: unknown, simpanFile: SimpanFile, opts: { setujuPdp?: boolean } = {}) {
  const db = dbIn as AnyDb;
  const baris = async (q: ReturnType<typeof sql>) => ((await db.execute(q)) as unknown as { rows: unknown[] }).rows;
  let seed = 42;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const around = (v: number, spread: number) => Math.round((v + (rnd() * 2 - 1) * spread) * 100) / 100;
  const hariIni = toISO(new Date());

  // ---------- Kebun & pengguna ----------
  const kebun = await db
    .insert(s.kebun)
    .values([
      { kode: "INT", nama: "Kebun Inti IOB", jenis: "inti", lokasi: "Contoh lokasi kebun inti" },
      { kode: "MTR-01", nama: "Mitra Contoh 1", jenis: "mitra", lokasi: "Desa contoh A" },
      { kode: "MTR-02", nama: "Mitra Contoh 2", jenis: "mitra", lokasi: "Desa contoh B" },
      { kode: "MTR-03", nama: "Mitra Contoh 3", jenis: "mitra", lokasi: "Desa contoh C" },
    ])
    .returning();
  const K = Object.fromEntries(kebun.map((k) => [k.kode, k.id]));

  const hash = (p: string) => bcrypt.hashSync(p, 10);
  const users = await db
    .insert(s.users)
    .values([
      { nama: "Admin IOB", username: "admin", passwordHash: hash("admin12345"), role: "admin" },
      { nama: "Staf Kebun", username: "staf", passwordHash: hash("staf12345"), role: "staf" },
      { nama: "Mitra Contoh 1", username: "mitra1", passwordHash: hash("mitra12345"), role: "mitra", kebunId: K["MTR-01"] },
      { nama: "Mitra Contoh 2", username: "mitra2", passwordHash: hash("mitra12345"), role: "mitra", kebunId: K["MTR-02"] },
    ])
    .returning();
  const STAF = users[1].id;

  // ---------- Komoditas & varietas (acuan contoh, silakan sesuaikan) ----------
  const kom = await db
    .insert(s.komoditas)
    .values([
      { nama: "Brokoli", grades: [] },
      { nama: "Wortel", pakaiGrade: true, grades: ["1", "2", "3"] },
      { nama: "Selada", grades: [] },
      { nama: "Kale", grades: [] },
      { nama: "Wheatgrass", grades: [] },
      { nama: "Bayam", grades: [] },
    ])
    .returning();
  const KM = Object.fromEntries(kom.map((k) => [k.nama, k.id]));
  const vars = await db
    .insert(s.varietas)
    .values([
      { komoditasId: KM.Brokoli, nama: "Broccolini", jarakTanam: "40 × 50 cm", caraSemai: "semai", hariSemai: 21, umurPanenHari: 60, lamaPanenMinggu: 6, populasiPerBedeng: 60, hasilKgPerBedengMinggu: 1.2, butirPerGram: 250 },
      { komoditasId: KM.Wortel, nama: "Baby carrot", jarakTanam: "baris 15 cm", caraSemai: "tebar", umurPanenHari: 70, lamaPanenMinggu: 3, populasiPerBedeng: 400, hasilKgPerBedengMinggu: 3, butirPerGram: 800 },
      { komoditasId: KM.Selada, nama: "Romaine", jarakTanam: "25 × 25 cm", caraSemai: "semai", hariSemai: 21, umurPanenHari: 45, lamaPanenMinggu: 2, populasiPerBedeng: 80, hasilKgPerBedengMinggu: 6, butirPerGram: 900 },
      { komoditasId: KM.Selada, nama: "Butterhead", jarakTanam: "25 × 25 cm", caraSemai: "semai", hariSemai: 21, umurPanenHari: 40, lamaPanenMinggu: 2, populasiPerBedeng: 80, hasilKgPerBedengMinggu: 5, butirPerGram: 900 },
      { komoditasId: KM.Kale, nama: "Curly kale", jarakTanam: "45 × 45 cm", caraSemai: "semai", hariSemai: 25, umurPanenHari: 55, lamaPanenMinggu: 10, populasiPerBedeng: 50, hasilKgPerBedengMinggu: 2, butirPerGram: 300 },
      { komoditasId: KM.Wheatgrass, nama: "Wheatgrass tray", jarakTanam: "tray rapat", caraSemai: "semai", hariSemai: 2, umurPanenHari: 8, lamaPanenMinggu: 1, populasiPerBedeng: 4000, hasilKgPerBedengMinggu: 4, butirPerGram: 25, catatan: "1 'bedeng' = 1 rak tray" },
      // Sengaja ada acuan kosong: tampil sebagai "belum tercatat".
      { komoditasId: KM.Bayam, nama: "Bayam hijau", caraSemai: "tebar", umurPanenHari: 30, lamaPanenMinggu: 2, hasilKgPerBedengMinggu: 4 },
    ])
    .returning();
  const V = Object.fromEntries(vars.map((v) => [v.nama, v]));

  // ---------- Bedeng ----------
  const bedengVals: (typeof s.bedeng.$inferInsert)[] = [];
  const add = (prefix: string, kebunId: number, count: number) => {
    for (let i = 1; i <= count; i++) bedengVals.push({ kode: `${prefix}${String(i).padStart(2, "0")}`, kebunId, luasM2: 10 });
  };
  add("INT-A", K.INT, 40);
  add("INT-B", K.INT, 30);
  add("M1-", K["MTR-01"], 20);
  add("M2-", K["MTR-02"], 15);
  add("M3-", K["MTR-03"], 15);
  const bedeng = await db.insert(s.bedeng).values(bedengVals).returning();
  const B = (kode: string) => bedeng.find((b) => b.kode === kode)!;

  // ---------- Tanam, cek hidup, panen ----------
  type Tanam = typeof s.tanam.$inferSelect;
  async function tanam(kode: string, v: string, umurHari: number, opts: Partial<typeof s.tanam.$inferInsert> = {}): Promise<Tanam> {
    const [t] = await db
      .insert(s.tanam)
      .values({ bedengId: B(kode).id, varietasId: V[v].id, tanggalTanam: addDays(hariIni, -umurHari), jumlahTanaman: V[v].populasiPerBedeng, createdBy: STAF, ...opts })
      .returning();
    return t;
  }
  async function cek(t: Tanam, hariSetelahTanam: number, persen: number | null, tindakan: "lanjut" | "sulam" | "bongkar" = "lanjut") {
    await db.insert(s.cekHidup).values({ tanamId: t.id, tanggal: addDays(t.tanggalTanam, hariSetelahTanam), persenHidup: persen, tindakan, createdBy: STAF });
  }
  const panenRows: { id: number; varietas: string; berat: number | null; tanggal: string }[] = [];
  async function panenMingguan(t: Tanam, v: string, base: number, sampaiHariLalu = 0) {
    const mulai = addDays(t.tanggalTanam, V[v].umurPanenHari!);
    for (let d = mulai; d <= addDays(hariIni, -sampaiHariLalu); d = addDays(d, 7)) {
      const berat = rnd() < 0.04 ? null : around(base, base * 0.25);
      const [p] = await db.insert(s.panen).values({ tanggal: d, bedengId: t.bedengId, tanamId: t.id, varietasId: t.varietasId, beratKg: berat, createdBy: STAF }).returning();
      panenRows.push({ id: p.id, varietas: v, berat, tanggal: d });
    }
  }

  // Broccolini: banyak bedeng dalam masa panen (data timbang aktual ±1,0 kg, sedikit di bawah asumsi 1,2).
  for (let i = 1; i <= 12; i++) {
    const umur = 60 + (i % 6) * 7 + 3;
    const t = await tanam(`INT-A${String(i).padStart(2, "0")}`, "Broccolini", umur);
    await cek(t, 10, 85 + (i % 3) * 5);
    await panenMingguan(t, "Broccolini", 1.0);
  }
  // Broccolini mitra 1
  for (let i = 1; i <= 6; i++) {
    const t = await tanam(`M1-${String(i).padStart(2, "0")}`, "Broccolini", 70 + i * 2);
    await cek(t, 9, 80 + i);
    await panenMingguan(t, "Broccolini", 0.9);
  }
  // Broccolini muda (segera / tumbuh / perlu cek hidup)
  for (let i = 13; i <= 16; i++) { const t = await tanam(`INT-A${i}`, "Broccolini", 50); await cek(t, 10, 92); }
  for (let i = 17; i <= 20; i++) { const t = await tanam(`INT-A${i}`, "Broccolini", 25); await cek(t, 10, 90); }
  for (let i = 21; i <= 23; i++) await tanam(`INT-A${i}`, "Broccolini", 9); // perlu cek hidup

  // Wortel baby
  for (let i = 1; i <= 6; i++) {
    const t = await tanam(`INT-B${String(i).padStart(2, "0")}`, "Baby carrot", 72 + (i % 3) * 5);
    await cek(t, 14, 88);
    await panenMingguan(t, "Baby carrot", 2.7);
  }
  for (let i = 7; i <= 10; i++) { const t = await tanam(`INT-B${String(i).padStart(2, "0")}`, "Baby carrot", 40); await cek(t, 14, 60); } // perlu dicek (<70%)
  // Wortel di mitra 2
  for (let i = 1; i <= 5; i++) { const t = await tanam(`M2-${String(i).padStart(2, "0")}`, "Baby carrot", 75); await cek(t, 14, 85); await panenMingguan(t, "Baby carrot", 2.4); }

  // Selada & kale, dengan tanaman sulam dan selip
  for (let i = 11; i <= 16; i++) {
    const t = await tanam(`INT-B${i}`, i % 2 ? "Romaine" : "Butterhead", 47);
    await cek(t, 8, 78, i === 12 ? "sulam" : "lanjut");
    await panenMingguan(t, i % 2 ? "Romaine" : "Butterhead", 5.2);
  }
  {
    const t = await tanam("INT-B17", "Curly kale", 70, { porsiBedeng: 0.5 }); // terisi sebagian
    await cek(t, 10, 95);
    await panenMingguan(t, "Curly kale", 1.0);
    await tanam("INT-B17", "Romaine", 20, { peran: "selip", porsiBedeng: 0.5, jumlahTanaman: 40 });
  }
  for (let i = 7; i <= 12; i++) { const t = await tanam(`M1-${String(i).padStart(2, "0")}`, "Curly kale", 80); await cek(t, 10, 90); await panenMingguan(t, "Curly kale", 1.8); }
  { const t = await tanam("M1-13", "Curly kale", 30); await cek(t, 10, 55, "sulam"); await tanam("M1-13", "Curly kale", 12, { peran: "sulam", jumlahTanaman: 20, porsiBedeng: 0.2 }); }
  // Perlu bongkar: masa panen lewat, belum dicatat bongkar
  for (const kode of ["INT-B18", "INT-B19", "M2-06"]) { const t = await tanam(kode, "Romaine", 80); await cek(t, 8, 90); await panenMingguan(t, "Romaine", 5, 14); }
  { const t = await tanam("M3-01", "Bayam hijau", 20); await cek(t, 10, 40, "bongkar"); }
  // Wheatgrass rak di kebun inti
  for (let i = 24; i <= 27; i++) { const t = await tanam(`INT-A${i}`, "Wheatgrass tray", 5); await cek(t, 3, 98); }

  // Siklus lama yang sudah selesai (riwayat)
  for (let i = 28; i <= 33; i++) {
    const [t] = await db.insert(s.tanam).values({ bedengId: B(`INT-A${i}`).id, varietasId: V.Romaine.id, tanggalTanam: addDays(hariIni, -120), status: "selesai", tanggalSelesai: addDays(hariIni, -60), alasanSelesai: i === 30 ? "rusak" : "bongkar", createdBy: STAF }).returning();
    await cek(t, 8, i === 30 ? 30 : 90, i === 30 ? "bongkar" : "lanjut");
  }

  // ---------- Penerimaan & sortir ----------
  const alasan = ["Busuk / layu", "Hama / berlubang", "Ukuran terlalu kecil", "Terlalu tua / berbunga", "Rusak saat angkut"];
  for (const p of panenRows) {
    if (p.berat == null) continue;
    if (p.tanggal > addDays(hariIni, -4) && rnd() < 0.7) continue; // sebagian panen terbaru belum disortir
    const diterima = Math.round(p.berat * (0.95 + rnd() * 0.05) * 100) / 100;
    const reject = Math.round(diterima * (rnd() * 0.15) * 100) / 100;
    const layak = Math.round((diterima - reject) * 100) / 100;
    const gradeKg = p.varietas === "Baby carrot" ? { "1": Math.round(layak * 0.5 * 100) / 100, "2": Math.round(layak * 0.35 * 100) / 100, "3": Math.round(layak * 0.15 * 100) / 100 } : null;
    await db.insert(s.penerimaan).values({
      panenId: p.id,
      tanggal: p.tanggal,
      beratDiterimaKg: diterima,
      layakJualKg: gradeKg ? Object.values(gradeKg).reduce((a, b) => a + b, 0) : layak,
      gradeKg,
      rejectKg: reject,
      alasanReject: reject > 0.05 ? alasan[Math.floor(rnd() * alasan.length)] : null,
      createdBy: STAF,
    });
  }

  // ---------- Permintaan mingguan (12 minggu lalu s/d 10 minggu depan) ----------
  const orderBase: Record<string, number> = { Broccolini: 18, "Baby carrot": 30, Romaine: 28, Butterhead: 20, "Curly kale": 14, "Wheatgrass tray": 12 };
  const senin = mondayOf(hariIni);
  for (const [v, base] of Object.entries(orderBase)) {
    for (let w = -12; w <= 10; w++) {
      await db.insert(s.permintaan).values({ varietasId: V[v].id, minggu: addDays(senin, w * 7), kgOrder: Math.round(around(base, base * 0.2)), createdBy: STAF });
    }
  }

  // ---------- Benih: saldo awal 3 kulkas ----------
  const batch = async (kode: string, v: string, gram: number, lokasi: string, beli: number, exp: number | null, sumber: string) => {
    const [b] = await db.insert(s.benihBatch).values({ kode, varietasId: V[v].id, tanggalBeli: addDays(hariIni, -beli), kedaluwarsa: exp == null ? null : addDays(hariIni, exp), sumber, lokasi, satuanAsal: "gram", jumlahAsal: gram }).returning();
    await db.insert(s.benihMutasi).values({ batchId: b.id, tanggal: addDays(hariIni, -30), jenis: "saldo_awal", gram, catatan: "Hitung fisik awal (contoh)", createdBy: STAF });
  };
  await batch("BRC-0425-A", "Broccolini", 4, "Kulkas 1", 220, 40, "Pemasok impor contoh");
  await batch("BRC-0825-B", "Broccolini", 10, "Kulkas 1", 100, 300, "Pemasok impor contoh");
  await batch("CAR-0625-A", "Baby carrot", 18, "Kulkas 2", 160, 200, "Pemasok lokal contoh");
  await batch("ROM-0725-A", "Romaine", 6, "Kulkas 2", 130, 250, "Pemasok lokal contoh");
  await batch("BUT-0725-A", "Butterhead", 2, "Kulkas 2", 130, 250, "Pemasok lokal contoh");
  await batch("KAL-0525-A", "Curly kale", 5, "Kulkas 3", 190, -5, "Pemasok impor contoh");
  await batch("KAL-0925-B", "Curly kale", 8, "Kulkas 3", 70, 330, "Pemasok impor contoh");
  await batch("WHG-1025-A", "Wheatgrass tray", 5000, "Kulkas 3", 40, 150, "Pemasok lokal contoh");

  // ---------- Rencana tanam ----------
  async function rencana(v: string, mulaiOffsetMinggu: number, minggu: number, target: number, status: "draft" | "disetujui", metode: "avg8" | "manual") {
    const vv = V[v];
    const mulai = addDays(senin, mulaiOffsetMinggu * 7);
    const hasil = vv.hasilKgPerBedengMinggu!;
    const calc = hitungRencana({ v: vv, mulaiPanen: mulai, jumlahMinggu: minggu, targetKgMinggu: target, hasilPerBedeng: hasil, caraSemai: vv.caraSemai });
    const [r] = await db.insert(s.rencanaTanam).values({ varietasId: vv.id, mulaiPanen: mulai, jumlahMinggu: minggu, metodeTarget: metode, targetKgMinggu: target, hasilPerBedeng: hasil, sumberHasil: "acuan", caraSemai: vv.caraSemai, status, createdBy: STAF }).returning();
    await db.insert(s.rencanaBatch).values(calc.batches.map((b) => ({ ...b, rencanaId: r.id })));
  }
  await rencana("Broccolini", 10, 12, 18, "disetujui", "avg8");
  await rencana("Romaine", 7, 8, 28, "disetujui", "avg8");
  await rencana("Wheatgrass tray", 1, 6, 12, "disetujui", "manual");
  await rencana("Curly kale", 12, 10, 14, "draft", "avg8");

  // ---------- Laporan mitra yang menunggu diperiksa ----------
  function placeholderPng(): Buffer {
    // PNG 64×64 abu kehijauan sebagai pengganti foto timbang contoh.
    const w = 64, h = 64;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) {
      raw[y * (w * 3 + 1)] = 0;
      for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 150; raw[o + 1] = 175; raw[o + 2] = 140; }
    }
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  }
  const mitraUser = users[2].id;
  const tM1 = (await baris(sql`select t.id, t.bedeng_id from tanam t join bedeng b on b.id = t.bedeng_id where b.kode = 'M1-02' and t.status = 'aktif' limit 1`))[0] as { id: number; bedeng_id: number };
  const [lp] = await db.insert(s.laporanMitra).values({ kebunId: K["MTR-01"], jenis: "panen", bedengId: tM1.bedeng_id, tanamId: tM1.id, tanggal: hariIni, data: { beratKg: 1.1, catatan: "Contoh laporan panen dari ponsel" }, createdBy: mitraUser }).returning();
  await simpanFile("contoh/timbang.png", placeholderPng(), "image/png");
  await db.insert(s.foto).values({ path: "contoh/timbang.png", mime: "image/png", laporanId: lp.id, uploadedBy: mitraUser });
  const tM13 = (await baris(sql`select t.id, t.bedeng_id from tanam t join bedeng b on b.id = t.bedeng_id where b.kode = 'M1-13' and t.peran = 'utama' and t.status = 'aktif' limit 1`))[0] as { id: number; bedeng_id: number };
  await db.insert(s.laporanMitra).values([
    { kebunId: K["MTR-01"], jenis: "cek_hidup", bedengId: tM13.bedeng_id, tanamId: tM13.id, tanggal: hariIni, data: { persenHidup: 75, tindakan: "lanjut", catatan: "Sulaman sudah tumbuh" }, createdBy: mitraUser },
    { kebunId: K["MTR-01"], jenis: "permintaan_benih", tanggal: hariIni, data: { varietasId: V["Curly kale"].id, jumlah: 2, satuan: "gram", catatan: "Untuk 4 bedeng baru" }, createdBy: mitraUser },
    { kebunId: K["MTR-01"], jenis: "kendala", tanggal: addDays(hariIni, -1), data: { catatan: "Air irigasi kecil 3 hari terakhir" }, createdBy: mitraUser },
  ]);

  await db.insert(s.auditLog).values({ aksi: "seed", tabel: "-", sesudah: { catatan: "Data contoh dimuat" } });
  if (opts.setujuPdp) await db.update(s.users).set({ persetujuanPdpAt: new Date() });
  return { bedeng: bedeng.length, panen: panenRows.length };
}
