import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  boolean,
  date,
  timestamp,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// Catatan: kolom angka sengaja nullable. NULL berarti "belum tercatat", bukan 0.
const kg = (name: string) => numeric(name, { precision: 12, scale: 3, mode: "number" });
const audit = {
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const roleEnum = pgEnum("role", ["admin", "staf", "mitra"]);
export const jenisKebunEnum = pgEnum("jenis_kebun", ["inti", "mitra"]);
export const caraSemaiEnum = pgEnum("cara_semai", ["semai", "tebar"]);
export const peranTanamEnum = pgEnum("peran_tanam", ["utama", "sulam", "selip"]);
export const statusTanamEnum = pgEnum("status_tanam", ["aktif", "selesai"]);
export const alasanSelesaiEnum = pgEnum("alasan_selesai", ["bongkar", "panen_habis", "rusak"]);
export const tindakanCekEnum = pgEnum("tindakan_cek", ["lanjut", "sulam", "bongkar"]);
export const statusReviewEnum = pgEnum("status_review", ["menunggu", "disetujui", "ditolak"]);
export const metodeTargetEnum = pgEnum("metode_target", ["avg4", "avg8", "avg12", "manual"]);
export const statusRencanaEnum = pgEnum("status_rencana", ["draft", "disetujui", "selesai", "batal"]);
export const statusBatchEnum = pgEnum("status_batch", ["rencana", "disemai", "ditanam", "batal"]);
export const satuanBenihEnum = pgEnum("satuan_benih", ["butir", "gram", "ons", "paket"]);
export const jenisMutasiEnum = pgEnum("jenis_mutasi", [
  "saldo_awal",
  "masuk",
  "semai",
  "tanam",
  "mitra",
  "penyesuaian",
  "rusak",
]);
export const jenisLaporanEnum = pgEnum("jenis_laporan", [
  "cek_hidup",
  "panen",
  "bongkar",
  "kendala",
  "permintaan_benih",
]);

// ---------- Master ----------
export const kebun = pgTable("kebun", {
  id: serial("id").primaryKey(),
  kode: text("kode").notNull().unique(),
  nama: text("nama").notNull(),
  jenis: jenisKebunEnum("jenis").notNull(),
  lokasi: text("lokasi"),
  aktif: boolean("aktif").notNull().default(true),
  ...audit,
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  nama: text("nama").notNull(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  kebunId: integer("kebun_id").references(() => kebun.id),
  telepon: text("telepon"),
  aktif: boolean("aktif").notNull().default(true),
  persetujuanPdpAt: timestamp("persetujuan_pdp_at", { withTimezone: true }),
  ...audit,
});

export const komoditas = pgTable("komoditas", {
  id: serial("id").primaryKey(),
  nama: text("nama").notNull().unique(),
  pakaiGrade: boolean("pakai_grade").notNull().default(false),
  grades: jsonb("grades").$type<string[]>().notNull().default([]),
  ...audit,
});

// Acuan tanam per varietas, bisa diubah.
export const varietas = pgTable("varietas", {
  id: serial("id").primaryKey(),
  komoditasId: integer("komoditas_id").notNull().references(() => komoditas.id),
  nama: text("nama").notNull(),
  jarakTanam: text("jarak_tanam"),
  caraSemai: caraSemaiEnum("cara_semai").notNull().default("semai"),
  hariSemai: integer("hari_semai"),
  umurPanenHari: integer("umur_panen_hari"),
  lamaPanenMinggu: integer("lama_panen_minggu"),
  populasiPerBedeng: integer("populasi_per_bedeng"),
  hasilKgPerBedengMinggu: kg("hasil_kg_per_bedeng_minggu"),
  butirPerGram: numeric("butir_per_gram", { precision: 12, scale: 3, mode: "number" }),
  cadanganBenihPersen: integer("cadangan_benih_persen").notNull().default(15),
  catatan: text("catatan"),
  ...audit,
});

export const bedeng = pgTable("bedeng", {
  id: serial("id").primaryKey(),
  kode: text("kode").notNull().unique(),
  kebunId: integer("kebun_id").notNull().references(() => kebun.id),
  luasM2: numeric("luas_m2", { precision: 8, scale: 2, mode: "number" }),
  aktif: boolean("aktif").notNull().default(true),
  catatan: text("catatan"),
  ...audit,
});

// ---------- Permintaan & rencana ----------
export const permintaan = pgTable(
  "permintaan",
  {
    id: serial("id").primaryKey(),
    varietasId: integer("varietas_id").notNull().references(() => varietas.id),
    minggu: date("minggu").notNull(), // Senin awal minggu
    kgOrder: kg("kg_order").notNull(),
    catatan: text("catatan"),
    createdBy: integer("created_by").references(() => users.id),
    ...audit,
  },
  (t) => [uniqueIndex("permintaan_var_minggu").on(t.varietasId, t.minggu)],
);

export const rencanaTanam = pgTable("rencana_tanam", {
  id: serial("id").primaryKey(),
  varietasId: integer("varietas_id").notNull().references(() => varietas.id),
  mulaiPanen: date("mulai_panen").notNull(),
  jumlahMinggu: integer("jumlah_minggu").notNull(),
  metodeTarget: metodeTargetEnum("metode_target").notNull(),
  targetKgMinggu: kg("target_kg_minggu").notNull(),
  hasilPerBedeng: kg("hasil_per_bedeng").notNull(),
  sumberHasil: text("sumber_hasil").notNull(), // "aktual" | "acuan"
  caraSemai: caraSemaiEnum("cara_semai").notNull(),
  status: statusRencanaEnum("status").notNull().default("draft"),
  catatan: text("catatan"),
  createdBy: integer("created_by").references(() => users.id),
  ...audit,
});

export const rencanaBatch = pgTable("rencana_batch", {
  id: serial("id").primaryKey(),
  rencanaId: integer("rencana_id").notNull().references(() => rencanaTanam.id, { onDelete: "cascade" }),
  urutan: integer("urutan").notNull(),
  tanggalSemai: date("tanggal_semai"),
  tanggalTanam: date("tanggal_tanam").notNull(),
  mulaiPanen: date("mulai_panen").notNull(),
  jumlahBedeng: integer("jumlah_bedeng").notNull(),
  benihButir: integer("benih_butir"),
  benihGram: numeric("benih_gram", { precision: 12, scale: 3, mode: "number" }),
  status: statusBatchEnum("status").notNull().default("rencana"),
  ...audit,
});

// ---------- Bedeng & tanaman ----------
export const tanam = pgTable(
  "tanam",
  {
    id: serial("id").primaryKey(),
    bedengId: integer("bedeng_id").notNull().references(() => bedeng.id),
    varietasId: integer("varietas_id").notNull().references(() => varietas.id),
    batchId: integer("batch_id").references(() => rencanaBatch.id),
    peran: peranTanamEnum("peran").notNull().default("utama"),
    tanggalTanam: date("tanggal_tanam").notNull(),
    jumlahTanaman: integer("jumlah_tanaman"),
    porsiBedeng: numeric("porsi_bedeng", { precision: 4, scale: 2, mode: "number" }).notNull().default(1),
    status: statusTanamEnum("status").notNull().default("aktif"),
    tanggalSelesai: date("tanggal_selesai"),
    alasanSelesai: alasanSelesaiEnum("alasan_selesai"),
    createdBy: integer("created_by").references(() => users.id),
    ...audit,
  },
  (t) => [index("tanam_bedeng").on(t.bedengId, t.status)],
);

export const cekHidup = pgTable("cek_hidup", {
  id: serial("id").primaryKey(),
  tanamId: integer("tanam_id").notNull().references(() => tanam.id),
  tanggal: date("tanggal").notNull(),
  persenHidup: integer("persen_hidup"),
  tindakan: tindakanCekEnum("tindakan").notNull(),
  catatan: text("catatan"),
  createdBy: integer("created_by").references(() => users.id),
  ...audit,
});

export const panen = pgTable(
  "panen",
  {
    id: serial("id").primaryKey(),
    tanggal: date("tanggal").notNull(),
    bedengId: integer("bedeng_id").notNull().references(() => bedeng.id),
    tanamId: integer("tanam_id").references(() => tanam.id),
    varietasId: integer("varietas_id").notNull().references(() => varietas.id),
    beratKg: kg("berat_kg"),
    catatan: text("catatan"),
    laporanId: integer("laporan_id"),
    createdBy: integer("created_by").references(() => users.id),
    ...audit,
  },
  (t) => [index("panen_tanggal").on(t.tanggal), index("panen_bedeng").on(t.bedengId)],
);

export const foto = pgTable("foto", {
  id: serial("id").primaryKey(),
  path: text("path").notNull(),
  mime: text("mime").notNull(),
  panenId: integer("panen_id").references(() => panen.id),
  laporanId: integer("laporan_id"),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Penerimaan & sortir pascapanen. Satu panen, satu penerimaan.
export const penerimaan = pgTable("penerimaan", {
  id: serial("id").primaryKey(),
  panenId: integer("panen_id").notNull().unique().references(() => panen.id),
  tanggal: date("tanggal").notNull(),
  beratDiterimaKg: kg("berat_diterima_kg"),
  layakJualKg: kg("layak_jual_kg"),
  gradeKg: jsonb("grade_kg").$type<Record<string, number>>(),
  rejectKg: kg("reject_kg"),
  alasanReject: text("alasan_reject"),
  catatan: text("catatan"),
  createdBy: integer("created_by").references(() => users.id),
  ...audit,
});

// ---------- Benih ----------
export const benihBatch = pgTable("benih_batch", {
  id: serial("id").primaryKey(),
  kode: text("kode").notNull().unique(),
  varietasId: integer("varietas_id").notNull().references(() => varietas.id),
  tanggalBeli: date("tanggal_beli"),
  sumber: text("sumber"),
  kedaluwarsa: date("kedaluwarsa"),
  satuanAsal: satuanBenihEnum("satuan_asal").notNull(),
  jumlahAsal: numeric("jumlah_asal", { precision: 12, scale: 3, mode: "number" }).notNull(),
  gramPerPaket: numeric("gram_per_paket", { precision: 10, scale: 3, mode: "number" }),
  lokasi: text("lokasi"),
  catatan: text("catatan"),
  ...audit,
});

// Semua mutasi disimpan dalam gram; positif = masuk, negatif = keluar.
export const benihMutasi = pgTable("benih_mutasi", {
  id: serial("id").primaryKey(),
  batchId: integer("batch_id").notNull().references(() => benihBatch.id),
  tanggal: date("tanggal").notNull(),
  jenis: jenisMutasiEnum("jenis").notNull(),
  gram: numeric("gram", { precision: 12, scale: 3, mode: "number" }).notNull(),
  kebunId: integer("kebun_id").references(() => kebun.id),
  rencanaBatchId: integer("rencana_batch_id").references(() => rencanaBatch.id),
  catatan: text("catatan"),
  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Laporan mitra ----------
export const laporanMitra = pgTable("laporan_mitra", {
  id: serial("id").primaryKey(),
  kebunId: integer("kebun_id").notNull().references(() => kebun.id),
  jenis: jenisLaporanEnum("jenis").notNull(),
  bedengId: integer("bedeng_id").references(() => bedeng.id),
  tanamId: integer("tanam_id").references(() => tanam.id),
  tanggal: date("tanggal").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  status: statusReviewEnum("status").notNull().default("menunggu"),
  catatanReview: text("catatan_review"),
  reviewedBy: integer("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdBy: integer("created_by").references(() => users.id),
  ...audit,
});

// ---------- Riwayat perubahan ----------
export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id),
    aksi: text("aksi").notNull(),
    tabel: text("tabel").notNull(),
    recordId: integer("record_id"),
    sebelum: jsonb("sebelum"),
    sesudah: jsonb("sesudah"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_tabel").on(t.tabel, t.recordId)],
);
