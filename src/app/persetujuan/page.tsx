import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { setujuiPdp } from "../actions/auth";

export default async function Persetujuan() {
  const s = await requireSession();
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="h1">Persetujuan pemrosesan data pribadi</h1>
      <div className="mt-4 space-y-3 text-sm leading-relaxed">
        <p>Halo {s.nama}. Sebelum memakai aplikasi, mohon baca ringkasan berikut.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Data yang kami simpan: nama, nama pengguna, nomor telepon (jika diisi), kebun yang Anda kelola, serta catatan kerja yang Anda kirim (panen, foto timbang, cek hidup, laporan).</li>
          <li>Tujuannya hanya untuk perencanaan tanam, pencatatan panen, dan pembayaran/penilaian hasil panen IOB.</li>
          <li>Setiap perubahan data dicatat (siapa, apa, kapan). Mitra hanya bisa melihat kebun dan bedeng miliknya.</li>
          <li>Anda dapat meminta salinan, perbaikan, atau penghapusan data pribadi Anda kepada admin IOB.</li>
        </ul>
        <p>
          Rincian lengkap ada di <Link href="/privasi" className="underline">kebijakan privasi</Link>.
        </p>
      </div>
      <form action={setujuiPdp} className="mt-6">
        <button className="btn btn-primary">Saya setuju dan lanjut</button>
      </form>
    </main>
  );
}
