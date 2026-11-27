CREATE TYPE "public"."alasan_selesai" AS ENUM('bongkar', 'panen_habis', 'rusak');--> statement-breakpoint
CREATE TYPE "public"."cara_semai" AS ENUM('semai', 'tebar');--> statement-breakpoint
CREATE TYPE "public"."jenis_kebun" AS ENUM('inti', 'mitra');--> statement-breakpoint
CREATE TYPE "public"."jenis_laporan" AS ENUM('cek_hidup', 'panen', 'bongkar', 'kendala', 'permintaan_benih');--> statement-breakpoint
CREATE TYPE "public"."jenis_mutasi" AS ENUM('saldo_awal', 'masuk', 'semai', 'tanam', 'mitra', 'penyesuaian', 'rusak');--> statement-breakpoint
CREATE TYPE "public"."metode_target" AS ENUM('avg4', 'avg8', 'avg12', 'manual');--> statement-breakpoint
CREATE TYPE "public"."peran_tanam" AS ENUM('utama', 'sulam', 'selip');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'staf', 'mitra');--> statement-breakpoint
CREATE TYPE "public"."satuan_benih" AS ENUM('butir', 'gram', 'ons', 'paket');--> statement-breakpoint
CREATE TYPE "public"."status_batch" AS ENUM('rencana', 'disemai', 'ditanam', 'batal');--> statement-breakpoint
CREATE TYPE "public"."status_rencana" AS ENUM('draft', 'disetujui', 'selesai', 'batal');--> statement-breakpoint
CREATE TYPE "public"."status_review" AS ENUM('menunggu', 'disetujui', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."status_tanam" AS ENUM('aktif', 'selesai');--> statement-breakpoint
CREATE TYPE "public"."tindakan_cek" AS ENUM('lanjut', 'sulam', 'bongkar');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"aksi" text NOT NULL,
	"tabel" text NOT NULL,
	"record_id" integer,
	"sebelum" jsonb,
	"sesudah" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bedeng" (
	"id" serial PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"kebun_id" integer NOT NULL,
	"luas_m2" numeric(8, 2),
	"aktif" boolean DEFAULT true NOT NULL,
	"catatan" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bedeng_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "benih_batch" (
	"id" serial PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"varietas_id" integer NOT NULL,
	"tanggal_beli" date,
	"sumber" text,
	"kedaluwarsa" date,
	"satuan_asal" "satuan_benih" NOT NULL,
	"jumlah_asal" numeric(12, 3) NOT NULL,
	"gram_per_paket" numeric(10, 3),
	"lokasi" text,
	"catatan" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "benih_batch_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "benih_mutasi" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"tanggal" date NOT NULL,
	"jenis" "jenis_mutasi" NOT NULL,
	"gram" numeric(12, 3) NOT NULL,
	"kebun_id" integer,
	"rencana_batch_id" integer,
	"catatan" text,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cek_hidup" (
	"id" serial PRIMARY KEY NOT NULL,
	"tanam_id" integer NOT NULL,
	"tanggal" date NOT NULL,
	"persen_hidup" integer,
	"tindakan" "tindakan_cek" NOT NULL,
	"catatan" text,
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "foto" (
	"id" serial PRIMARY KEY NOT NULL,
	"path" text NOT NULL,
	"mime" text NOT NULL,
	"panen_id" integer,
	"laporan_id" integer,
	"uploaded_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kebun" (
	"id" serial PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"jenis" "jenis_kebun" NOT NULL,
	"lokasi" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kebun_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "komoditas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"pakai_grade" boolean DEFAULT false NOT NULL,
	"grades" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "komoditas_nama_unique" UNIQUE("nama")
);
--> statement-breakpoint
CREATE TABLE "laporan_mitra" (
	"id" serial PRIMARY KEY NOT NULL,
	"kebun_id" integer NOT NULL,
	"jenis" "jenis_laporan" NOT NULL,
	"bedeng_id" integer,
	"tanam_id" integer,
	"tanggal" date NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "status_review" DEFAULT 'menunggu' NOT NULL,
	"catatan_review" text,
	"reviewed_by" integer,
	"reviewed_at" timestamp with time zone,
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "panen" (
	"id" serial PRIMARY KEY NOT NULL,
	"tanggal" date NOT NULL,
	"bedeng_id" integer NOT NULL,
	"tanam_id" integer,
	"varietas_id" integer NOT NULL,
	"berat_kg" numeric(12, 3),
	"catatan" text,
	"laporan_id" integer,
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "penerimaan" (
	"id" serial PRIMARY KEY NOT NULL,
	"panen_id" integer NOT NULL,
	"tanggal" date NOT NULL,
	"berat_diterima_kg" numeric(12, 3),
	"layak_jual_kg" numeric(12, 3),
	"grade_kg" jsonb,
	"reject_kg" numeric(12, 3),
	"alasan_reject" text,
	"catatan" text,
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "penerimaan_panen_id_unique" UNIQUE("panen_id")
);
--> statement-breakpoint
CREATE TABLE "permintaan" (
	"id" serial PRIMARY KEY NOT NULL,
	"varietas_id" integer NOT NULL,
	"minggu" date NOT NULL,
	"kg_order" numeric(12, 3) NOT NULL,
	"catatan" text,
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rencana_batch" (
	"id" serial PRIMARY KEY NOT NULL,
	"rencana_id" integer NOT NULL,
	"urutan" integer NOT NULL,
	"tanggal_semai" date,
	"tanggal_tanam" date NOT NULL,
	"mulai_panen" date NOT NULL,
	"jumlah_bedeng" integer NOT NULL,
	"benih_butir" integer,
	"benih_gram" numeric(12, 3),
	"status" "status_batch" DEFAULT 'rencana' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rencana_tanam" (
	"id" serial PRIMARY KEY NOT NULL,
	"varietas_id" integer NOT NULL,
	"mulai_panen" date NOT NULL,
	"jumlah_minggu" integer NOT NULL,
	"metode_target" "metode_target" NOT NULL,
	"target_kg_minggu" numeric(12, 3) NOT NULL,
	"hasil_per_bedeng" numeric(12, 3) NOT NULL,
	"sumber_hasil" text NOT NULL,
	"cara_semai" "cara_semai" NOT NULL,
	"status" "status_rencana" DEFAULT 'draft' NOT NULL,
	"catatan" text,
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tanam" (
	"id" serial PRIMARY KEY NOT NULL,
	"bedeng_id" integer NOT NULL,
	"varietas_id" integer NOT NULL,
	"batch_id" integer,
	"peran" "peran_tanam" DEFAULT 'utama' NOT NULL,
	"tanggal_tanam" date NOT NULL,
	"jumlah_tanaman" integer,
	"porsi_bedeng" numeric(4, 2) DEFAULT 1 NOT NULL,
	"status" "status_tanam" DEFAULT 'aktif' NOT NULL,
	"tanggal_selesai" date,
	"alasan_selesai" "alasan_selesai",
	"created_by" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "role" NOT NULL,
	"kebun_id" integer,
	"telepon" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"persetujuan_pdp_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "varietas" (
	"id" serial PRIMARY KEY NOT NULL,
	"komoditas_id" integer NOT NULL,
	"nama" text NOT NULL,
	"jarak_tanam" text,
	"cara_semai" "cara_semai" DEFAULT 'semai' NOT NULL,
	"hari_semai" integer,
	"umur_panen_hari" integer,
	"lama_panen_minggu" integer,
	"populasi_per_bedeng" integer,
	"hasil_kg_per_bedeng_minggu" numeric(12, 3),
	"butir_per_gram" numeric(12, 3),
	"cadangan_benih_persen" integer DEFAULT 15 NOT NULL,
	"catatan" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bedeng" ADD CONSTRAINT "bedeng_kebun_id_kebun_id_fk" FOREIGN KEY ("kebun_id") REFERENCES "public"."kebun"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benih_batch" ADD CONSTRAINT "benih_batch_varietas_id_varietas_id_fk" FOREIGN KEY ("varietas_id") REFERENCES "public"."varietas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benih_mutasi" ADD CONSTRAINT "benih_mutasi_batch_id_benih_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."benih_batch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benih_mutasi" ADD CONSTRAINT "benih_mutasi_kebun_id_kebun_id_fk" FOREIGN KEY ("kebun_id") REFERENCES "public"."kebun"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benih_mutasi" ADD CONSTRAINT "benih_mutasi_rencana_batch_id_rencana_batch_id_fk" FOREIGN KEY ("rencana_batch_id") REFERENCES "public"."rencana_batch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benih_mutasi" ADD CONSTRAINT "benih_mutasi_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cek_hidup" ADD CONSTRAINT "cek_hidup_tanam_id_tanam_id_fk" FOREIGN KEY ("tanam_id") REFERENCES "public"."tanam"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cek_hidup" ADD CONSTRAINT "cek_hidup_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foto" ADD CONSTRAINT "foto_panen_id_panen_id_fk" FOREIGN KEY ("panen_id") REFERENCES "public"."panen"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foto" ADD CONSTRAINT "foto_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan_mitra" ADD CONSTRAINT "laporan_mitra_kebun_id_kebun_id_fk" FOREIGN KEY ("kebun_id") REFERENCES "public"."kebun"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan_mitra" ADD CONSTRAINT "laporan_mitra_bedeng_id_bedeng_id_fk" FOREIGN KEY ("bedeng_id") REFERENCES "public"."bedeng"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan_mitra" ADD CONSTRAINT "laporan_mitra_tanam_id_tanam_id_fk" FOREIGN KEY ("tanam_id") REFERENCES "public"."tanam"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan_mitra" ADD CONSTRAINT "laporan_mitra_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan_mitra" ADD CONSTRAINT "laporan_mitra_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "panen" ADD CONSTRAINT "panen_bedeng_id_bedeng_id_fk" FOREIGN KEY ("bedeng_id") REFERENCES "public"."bedeng"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "panen" ADD CONSTRAINT "panen_tanam_id_tanam_id_fk" FOREIGN KEY ("tanam_id") REFERENCES "public"."tanam"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "panen" ADD CONSTRAINT "panen_varietas_id_varietas_id_fk" FOREIGN KEY ("varietas_id") REFERENCES "public"."varietas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "panen" ADD CONSTRAINT "panen_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "penerimaan" ADD CONSTRAINT "penerimaan_panen_id_panen_id_fk" FOREIGN KEY ("panen_id") REFERENCES "public"."panen"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "penerimaan" ADD CONSTRAINT "penerimaan_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permintaan" ADD CONSTRAINT "permintaan_varietas_id_varietas_id_fk" FOREIGN KEY ("varietas_id") REFERENCES "public"."varietas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permintaan" ADD CONSTRAINT "permintaan_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rencana_batch" ADD CONSTRAINT "rencana_batch_rencana_id_rencana_tanam_id_fk" FOREIGN KEY ("rencana_id") REFERENCES "public"."rencana_tanam"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rencana_tanam" ADD CONSTRAINT "rencana_tanam_varietas_id_varietas_id_fk" FOREIGN KEY ("varietas_id") REFERENCES "public"."varietas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rencana_tanam" ADD CONSTRAINT "rencana_tanam_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanam" ADD CONSTRAINT "tanam_bedeng_id_bedeng_id_fk" FOREIGN KEY ("bedeng_id") REFERENCES "public"."bedeng"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanam" ADD CONSTRAINT "tanam_varietas_id_varietas_id_fk" FOREIGN KEY ("varietas_id") REFERENCES "public"."varietas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanam" ADD CONSTRAINT "tanam_batch_id_rencana_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."rencana_batch"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanam" ADD CONSTRAINT "tanam_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_kebun_id_kebun_id_fk" FOREIGN KEY ("kebun_id") REFERENCES "public"."kebun"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "varietas" ADD CONSTRAINT "varietas_komoditas_id_komoditas_id_fk" FOREIGN KEY ("komoditas_id") REFERENCES "public"."komoditas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_tabel" ON "audit_log" USING btree ("tabel","record_id");--> statement-breakpoint
CREATE INDEX "panen_tanggal" ON "panen" USING btree ("tanggal");--> statement-breakpoint
CREATE INDEX "panen_bedeng" ON "panen" USING btree ("bedeng_id");--> statement-breakpoint
CREATE UNIQUE INDEX "permintaan_var_minggu" ON "permintaan" USING btree ("varietas_id","minggu");--> statement-breakpoint
CREATE INDEX "tanam_bedeng" ON "tanam" USING btree ("bedeng_id","status");