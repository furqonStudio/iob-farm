export default function Privasi() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-sm leading-relaxed">
      <h1 className="h1 mb-4">Kebijakan privasi IOB Kebun</h1>
      <div className="space-y-3">
        <p>Aplikasi ini dikelola oleh Island Organics Bali (IOB) sebagai pengendali data, mengikuti UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.</p>
        <h2 className="h2 pt-2">Data yang diproses</h2>
        <p>Nama, nama pengguna, nomor telepon (opsional), keterkaitan dengan kebun mitra, serta catatan operasional (tanam, cek hidup, panen, foto timbang, penerimaan dan sortir).</p>
        <h2 className="h2 pt-2">Dasar dan tujuan</h2>
        <p>Persetujuan pengguna dan pelaksanaan kerja sama kemitraan: perencanaan tanam, pencatatan panen, transparansi hasil sortir kepada mitra.</p>
        <h2 className="h2 pt-2">Akses dan keamanan</h2>
        <p>Akses berdasarkan peran (admin, staf, mitra). Mitra hanya melihat data kebunnya sendiri. Kata sandi disimpan dalam bentuk hash. Setiap perubahan tercatat di riwayat perubahan.</p>
        <h2 className="h2 pt-2">Hak subjek data</h2>
        <p>Anda berhak mengakses, memperbaiki, meminta salinan, menarik persetujuan, dan meminta penghapusan data pribadi. Hubungi admin IOB. Data operasional kebun (berat panen, dll.) tetap disimpan sebagai milik IOB, tetapi identitas pribadi akan dianonimkan.</p>
        <h2 className="h2 pt-2">Penyimpanan</h2>
        <p>Data disimpan di server milik/dikelola IOB dan dapat diekspor penuh ke CSV/Excel.</p>
      </div>
    </main>
  );
}
