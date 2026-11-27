// Logika murni (tanpa database) supaya mudah diuji dan dibaca.
import { addDays, diffDays, mondayOf } from "./dates";

export const CEK_HIDUP_SETELAH_HARI = 7;
export const BATAS_HIDUP_PERSEN = 70;
export const TANPA_AKTIVITAS_HARI = 14;
export const MIN_DATA_HASIL = 4;

export type StatusBedeng =
  | "perlu_bongkar"
  | "perlu_cek_hidup"
  | "perlu_dicek"
  | "siap_panen"
  | "segera"
  | "tumbuh"
  | "kosong";

export const STATUS_LABEL: Record<StatusBedeng, string> = {
  perlu_bongkar: "Perlu bongkar",
  perlu_cek_hidup: "Perlu cek hidup",
  perlu_dicek: "Perlu dicek",
  siap_panen: "Siap panen",
  segera: "1–2 minggu lagi",
  tumbuh: "Tumbuh",
  kosong: "Kosong / tersedia",
};
export const STATUS_URUT: StatusBedeng[] = [
  "siap_panen",
  "segera",
  "tumbuh",
  "perlu_cek_hidup",
  "perlu_dicek",
  "perlu_bongkar",
  "kosong",
];
const PRIORITAS: StatusBedeng[] = ["perlu_bongkar", "perlu_cek_hidup", "perlu_dicek", "siap_panen", "segera", "tumbuh", "kosong"];

export type AcuanVarietas = {
  umurPanenHari: number | null;
  lamaPanenMinggu: number | null;
  hariSemai?: number | null;
};

export type TanamInfo = {
  tanggalTanam: string;
  acuan: AcuanVarietas;
  cekTerakhir: { tanggal: string; persenHidup: number | null; tindakan: "lanjut" | "sulam" | "bongkar" } | null;
  panenTerakhir: string | null;
};

export function jendelaPanen(tanggalTanam: string, a: AcuanVarietas) {
  if (a.umurPanenHari == null) return null;
  const mulai = addDays(tanggalTanam, a.umurPanenHari);
  const akhir = addDays(mulai, (a.lamaPanenMinggu ?? 1) * 7);
  return { mulai, akhir };
}

export function statusTanam(t: TanamInfo, hariIni: string): { status: StatusBedeng; alasan: string } {
  const umur = diffDays(hariIni, t.tanggalTanam);
  const j = jendelaPanen(t.tanggalTanam, t.acuan);
  const cek = t.cekTerakhir;
  if (cek?.tindakan === "bongkar") return { status: "perlu_bongkar", alasan: `Cek hidup ${cek.tanggal}: tindakan bongkar` };
  if (j && diffDays(hariIni, j.akhir) > 7) return { status: "perlu_bongkar", alasan: `Masa panen berakhir ${j.akhir}` };
  if (!cek && umur >= CEK_HIDUP_SETELAH_HARI) return { status: "perlu_cek_hidup", alasan: `Umur ${umur} hari, belum ada cek hidup` };
  if (cek && cek.persenHidup != null && cek.persenHidup < BATAS_HIDUP_PERSEN && cek.tindakan === "lanjut")
    return { status: "perlu_dicek", alasan: `Hidup ${cek.persenHidup}% (< ${BATAS_HIDUP_PERSEN}%)` };
  if (cek?.tindakan === "sulam") return { status: "perlu_dicek", alasan: "Ditandai perlu sulam" };
  if (j && hariIni >= j.mulai) {
    const terakhir = t.panenTerakhir ?? j.mulai;
    if (diffDays(hariIni, terakhir) > TANPA_AKTIVITAS_HARI)
      return { status: "perlu_dicek", alasan: `Tidak ada panen tercatat sejak ${terakhir}` };
    return { status: "siap_panen", alasan: `Masa panen ${j.mulai} s/d ${j.akhir}` };
  }
  if (j && diffDays(j.mulai, hariIni) <= 14) return { status: "segera", alasan: `Mulai panen ${j.mulai}` };
  if (!j) return { status: "tumbuh", alasan: "Umur panen belum diisi di acuan varietas" };
  return { status: "tumbuh", alasan: `Mulai panen ${j.mulai}` };
}

export function statusBedeng(list: TanamInfo[], hariIni: string): { status: StatusBedeng; alasan: string } {
  if (list.length === 0) return { status: "kosong", alasan: "Tidak ada tanaman aktif" };
  const all = list.map((t) => statusTanam(t, hariIni));
  all.sort((a, b) => PRIORITAS.indexOf(a.status) - PRIORITAS.indexOf(b.status));
  return all[0];
}

/**
 * Hasil aktual kg per bedeng per minggu: jumlahkan panen per (bedeng, minggu),
 * lalu rata-rata. Dipakai jika datanya cukup; jika tidak, pakai acuan.
 */
export function hasilAktual(rows: { bedengId: number; tanggal: string; beratKg: number | null }[]) {
  const per = new Map<string, number>();
  for (const r of rows) {
    if (r.beratKg == null) continue;
    const k = `${r.bedengId}|${mondayOf(r.tanggal)}`;
    per.set(k, (per.get(k) ?? 0) + r.beratKg);
  }
  const vals = [...per.values()];
  if (vals.length === 0) return { nilai: null as number | null, n: 0 };
  return { nilai: vals.reduce((a, b) => a + b, 0) / vals.length, n: vals.length };
}

export function pilihHasil(acuan: number | null, aktual: { nilai: number | null; n: number }) {
  if (aktual.nilai != null && aktual.n >= MIN_DATA_HASIL) return { nilai: aktual.nilai, sumber: "aktual" as const };
  if (acuan != null) return { nilai: acuan, sumber: "acuan" as const };
  if (aktual.nilai != null) return { nilai: aktual.nilai, sumber: "aktual" as const };
  return { nilai: null, sumber: "acuan" as const };
}

export type VarietasPlan = AcuanVarietas & {
  caraSemai: "semai" | "tebar";
  hariSemai: number | null;
  populasiPerBedeng: number | null;
  butirPerGram: number | null;
  cadanganBenihPersen: number;
};

export type BatchHitung = {
  urutan: number;
  tanggalSemai: string | null;
  tanggalTanam: string;
  mulaiPanen: string;
  jumlahBedeng: number;
  benihButir: number | null;
  benihGram: number | null;
};

/**
 * Dari target kg/minggu, hitung jadwal tanam bertahap supaya pasokan tidak putus:
 * satu batch menutup `lamaPanenMinggu` minggu, jadi butuh ceil(jumlahMinggu / lamaPanen) batch.
 */
export function hitungRencana(input: {
  v: VarietasPlan;
  mulaiPanen: string;
  jumlahMinggu: number;
  targetKgMinggu: number;
  hasilPerBedeng: number;
  caraSemai: "semai" | "tebar";
}): { batches: BatchHitung[]; peringatan: string[] } {
  const { v } = input;
  const peringatan: string[] = [];
  if (v.umurPanenHari == null) throw new Error("Umur panen varietas belum diisi di acuan tanam.");
  if (input.hasilPerBedeng <= 0) throw new Error("Hasil per bedeng harus lebih dari 0.");
  const lama = Math.max(1, v.lamaPanenMinggu ?? 1);
  const n = Math.max(1, Math.ceil(input.jumlahMinggu / lama));
  const bedeng = Math.ceil(input.targetKgMinggu / input.hasilPerBedeng);
  if (v.populasiPerBedeng == null) peringatan.push("Populasi per bedeng belum diisi; kebutuhan benih belum bisa dihitung.");
  else if (v.butirPerGram == null) peringatan.push("Konversi butir per gram belum diisi; kebutuhan benih hanya dalam butir.");
  if (input.caraSemai === "semai" && v.hariSemai == null) peringatan.push("Lama semai belum diisi; tanggal semai belum bisa dihitung.");

  const batches: BatchHitung[] = [];
  for (let i = 0; i < n; i++) {
    const mulai = addDays(input.mulaiPanen, i * lama * 7);
    const tanam = addDays(mulai, -v.umurPanenHari);
    const semai = input.caraSemai === "semai" && v.hariSemai != null ? addDays(tanam, -v.hariSemai) : null;
    const butir = v.populasiPerBedeng != null ? Math.ceil(bedeng * v.populasiPerBedeng * (1 + v.cadanganBenihPersen / 100)) : null;
    const gram = butir != null && v.butirPerGram ? Math.round((butir / v.butirPerGram) * 100) / 100 : null;
    batches.push({ urutan: i + 1, tanggalSemai: semai, tanggalTanam: tanam, mulaiPanen: mulai, jumlahBedeng: bedeng, benihButir: butir, benihGram: gram });
  }
  return { batches, peringatan };
}

/** Rata-rata order N minggu terakhir (minggu tanpa order tidak dihitung sebagai 0). */
export function rataRataOrder(orders: { minggu: string; kgOrder: number }[], hariIni: string, n: number) {
  const akhir = mondayOf(hariIni);
  const awal = addDays(akhir, -7 * n);
  const dalam = orders.filter((o) => o.minggu >= awal && o.minggu < akhir);
  if (dalam.length === 0) return null;
  return dalam.reduce((a, o) => a + o.kgOrder, 0) / dalam.length;
}

export function keGram(satuan: "butir" | "gram" | "ons" | "paket", jumlah: number, butirPerGram: number | null, gramPerPaket: number | null): number {
  switch (satuan) {
    case "gram":
      return jumlah;
    case "ons":
      return jumlah * 100;
    case "paket":
      if (!gramPerPaket) throw new Error("Isi gram per paket untuk satuan paket.");
      return jumlah * gramPerPaket;
    case "butir":
      if (!butirPerGram) throw new Error("Konversi butir per gram varietas ini belum diisi.");
      return jumlah / butirPerGram;
  }
}

/** Urutan pakai batch: kedaluwarsa paling awal, lalu tanggal beli paling lama. */
export function urutFefo<T extends { kedaluwarsa: string | null; tanggalBeli: string | null; id: number }>(b: T[]): T[] {
  const k = (s: string | null) => s ?? "9999-12-31";
  return [...b].sort((x, y) => k(x.kedaluwarsa).localeCompare(k(y.kedaluwarsa)) || k(x.tanggalBeli).localeCompare(k(y.tanggalBeli)) || x.id - y.id);
}

export function alokasiFefo<T extends { kedaluwarsa: string | null; tanggalBeli: string | null; id: number; stokGram: number }>(batches: T[], gram: number) {
  const out: { batchId: number; gram: number }[] = [];
  let sisa = gram;
  for (const b of urutFefo(batches)) {
    if (sisa <= 0) break;
    if (b.stokGram <= 0) continue;
    const ambil = Math.min(b.stokGram, sisa);
    out.push({ batchId: b.id, gram: Math.round(ambil * 1000) / 1000 });
    sisa -= ambil;
  }
  return { alokasi: out, kurangGram: Math.max(0, Math.round(sisa * 1000) / 1000) };
}
