# IOB Kebun

Aplikasi pencatatan dan perencanaan kebun untuk Island Organics Bali: permintaan → rencana tanam → semai → bedeng → panen + foto timbang → penerimaan & sortir, plus stok benih dan portal mitra plasma.

Stack: Next.js 15 (App Router, server actions) · Drizzle ORM · PostgreSQL · Tailwind v4 · jose (sesi) · bcryptjs.

## Menjalankan lokal

```bash
pnpm install
cp .env.example .env          # isi SESSION_SECRET (openssl rand -hex 32)
pnpm db:setup                 # migrasi + data CONTOH
pnpm dev                      # http://localhost:3100
```

Tanpa `DATABASE_URL`, aplikasi memakai Postgres tertanam (PGlite) di `storage/pglite`, jadi tidak perlu server database. PGlite hanya boleh dibuka satu proses: matikan `pnpm dev` sebelum menjalankan `db:seed`.

Untuk produksi, isi `DATABASE_URL` dengan PostgreSQL sungguhan, lalu `pnpm db:migrate && pnpm build && pnpm start`.

Akun contoh: `admin / admin12345`, `staf / staf12345`, `mitra1 / mitra12345`. Ganti atau nonaktifkan sebelum dipakai sungguhan. `pnpm db:seed --force` mengosongkan database dan mengisi ulang data contoh.

## Deploy ke Vercel

### Mode demo (tanpa database)

Deploy saja tanpa environment variable apa pun. Jika `DATABASE_URL` kosong, aplikasi berjalan dalam **mode demo**:
Postgres di memori yang otomatis diisi data contoh saat server menyala, banner "Mode demo" di setiap halaman, dan akun contoh ditampilkan di halaman login.
Semua perubahan (dan foto yang diunggah, disimpan di `/tmp`) **hilang saat Vercel memulai ulang server**, dan tiap instance server punya datanya sendiri. Gunakan hanya untuk mencoba atau presentasi.

Batas Vercel: unggahan per permintaan maksimal ±4,5 MB, jadi foto timbang dari ponsel sebaiknya tidak beresolusi penuh.

### Produksi (data permanen)

Untuk data sungguhan, tiga hal ini wajib:

1. **Database Postgres.** Paling mudah: Vercel → Storage / Marketplace → **Neon** → hubungkan ke project. `DATABASE_URL` otomatis terisi. Bisa juga Postgres lain (Supabase, server sendiri).
2. **Environment Variables** di Vercel (Settings → Environment Variables):
   - `DATABASE_URL` — dari langkah 1
   - `SESSION_SECRET` — string acak ≥32 karakter (`openssl rand -hex 32`)
   - `TZ=Asia/Makassar`
   - `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (dan `S3_ENDPOINT` untuk Cloudflare R2 / S3-kompatibel) — untuk foto timbang
3. **Isi skema & akun admin** dari komputer Anda, sekali saja (dan setiap ada migrasi baru):
   ```bash
   DATABASE_URL="postgres://..." pnpm db:migrate
   DATABASE_URL="postgres://..." pnpm db:admin admin "kata-sandi-kuat" "Nama Admin"
   ```
   Data contoh hanya untuk database uji: `DATABASE_URL=... pnpm db:seed --demo`.

Setelah env diubah, lakukan **Redeploy** di Vercel. Begitu `DATABASE_URL` diisi, mode demo mati dan `SESSION_SECRET` menjadi wajib (tanpanya login menampilkan pesan konfigurasi).

## Pemetaan kebutuhan → fitur

| Kebutuhan | Di aplikasi |
|---|---|
| 1. Rencana tanam berbasis permintaan | **Permintaan & kekurangan**: order vs realisasi (minggu lalu) dan order vs proyeksi pasokan (minggu depan). **Rencana tanam**: target dari rata-rata 4/8/12 minggu atau manual → bedeng, benih (butir & gram), jadwal semai/tanam bertahap, dibandingkan dengan stok benih dan bedeng kosong. Hasil per bedeng otomatis memakai data timbang aktual bila ada ≥4 data bedeng-minggu. |
| 2. Pelacakan bedeng | **Bedeng**: kode lintas kebun inti & mitra, riwayat tanam/cek hidup/panen/bongkar. Beberapa tanaman per bedeng (utama/sulam/selip) dengan porsi bedeng. Tanam utama ditolak jika bedeng belum dicatat bongkar. Tutup siklus lebih awal (panen habis/rusak). Acuan tanam per varietas di **Data master**. |
| 3. Stok benih | **Stok benih**: batch dengan sumber, tanggal beli, kedaluwarsa, lokasi kulkas; satuan butir/gram/ons/paket dikonversi ke gram; pemakaian semai/tanam/mitra otomatis FEFO; proyeksi 5 bulan + tanggal pesan paling lambat (waktu kirim 12 minggu); saldo awal hitung fisik. |
| 4. Semai | **Daftar semai**: batch dari rencana bercara semai (termasuk Wheatgrass) otomatis masuk. Pilihan semai dulu / tebar langsung per rencana. |
| 5. Jadwal & catat panen | Status bedeng: siap panen, 1–2 minggu lagi, tumbuh, perlu cek hidup, perlu dicek, perlu bongkar. **Panen**: per bedeng, berat, foto timbang (kamera ponsel), dicari menurut tanggal/bedeng/tanaman. |
| 6. Penerimaan & sortir | **Penerimaan & sortir**: berat panen vs diterima + selisih, kg per grade (komoditas bergrade) atau layak jual, reject + alasan wajib, rekap per sumber. |
| 7. Mitra plasma | `/mitra` (ponsel): jadwal panen, tanaman aktif, bedeng perlu dicek, kirim laporan (cek hidup, panen + foto, bongkar, kendala, minta benih), hasil penerimaan & alasan reject. Data dibatasi ke kebun sendiri. **Laporan mitra**: diperiksa tim IOB (bisa dikoreksi) sebelum masuk rekap. |
| 8. Data & sistem | Login per orang, peran admin/staf/mitra. **Riwayat perubahan** (audit log). Penguncian versi: simpan ditolak bila data sudah diubah orang lain. Nilai kosong tampil "belum tercatat", bukan 0. Master bisa ditambah tanpa ubah alur. **Ekspor data** CSV (bisa dibuka Excel). UU PDP: persetujuan saat login pertama, kebijakan privasi, anonimkan akun. |
| Indikator | Sinkronisasi bulanan (kg order terpenuhi realisasi layak jual) di Ringkasan dan Permintaan; kekurangan kg per minggu ke depan. |

## Asumsi yang perlu dikonfirmasi ke IOB

- **Realisasi** = kg layak jual hasil sortir pada minggu panen. Panen yang belum disortir belum dihitung.
- **Hasil aktual** = rata-rata kg per (bedeng, minggu) yang ada panennya, 12 minggu terakhir.
- **Umur panen** dihitung dari tanggal tanam/pindah tanam (bukan tanggal semai).
- **Status bedeng**: cek hidup diharapkan ≥7 hari setelah tanam; "perlu dicek" bila hidup <70%, ditandai sulam, atau tidak ada panen >14 hari di masa panen; "perlu bongkar" bila cek hidup memutuskan bongkar atau masa panen lewat >7 hari. Angka ini ada di `src/lib/domain.ts`.
- **Sinkronisasi** = Σ min(order, realisasi) / Σ order per bulan.
- Permintaan benih dari mitra disetujui di Laporan mitra, lalu pengambilan dicatat di Stok benih.
- Semua angka di data contoh adalah karangan untuk mencoba aplikasi, bukan data IOB.

## Struktur

```
src/db/schema.ts        skema database (Drizzle)
src/lib/domain.ts       logika murni: status bedeng, rencana, FEFO, konversi
src/lib/queries.ts      kueri baca (grid permintaan, proyeksi benih, rekap)
src/lib/ops.ts          operasi tulis bersama (tanam, panen, bongkar, foto, benih)
src/lib/data.ts         audit log + update berversi
src/app/(staf)/         halaman admin & staf
src/app/mitra/          portal mitra (ponsel)
src/app/actions/        server actions
scripts/                migrasi & data contoh
storage/                PGlite + foto (lokal; jangan di-commit)
```

Foto disimpan di S3 bila `S3_BUCKET` diisi (wajib di Vercel), selain itu di `UPLOAD_DIR` lokal. Foto selalu privat: hanya bisa dibuka lewat `/api/foto/:id` setelah login, dan mitra hanya bisa membuka foto kebunnya sendiri.

## Belum dikerjakan (fase berikutnya)

Pembagian kg per pelanggan/pesanan hotel-restoran, pengiriman dan penelusuran ke pelanggan, portal klien & kurir, printer stiker/barcode batch benih, unduhan .xlsx langsung (sekarang CSV), dan antrean offline untuk lapangan tanpa sinyal.
