import clsx from "clsx";
import { desc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { listKebun, listVarietas, namaVarietas, proyeksiBenih, stokBenih } from "@/lib/queries";
import { addDays, diffDays, fmtDate, fmtShort, today } from "@/lib/dates";
import { num } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageHeader, Pill, Section, Empty, Belum } from "@/components/ui";
import { mutasiBenih, tambahBatchBenih } from "../../actions/benih";

const LEAD_MINGGU = 12; // pengiriman benih bisa 2–3 bulan

export default async function BenihPage() {
  const db = await getDb();
  const [stok, proyeksi, vars, kebun, mutasi] = await Promise.all([
    stokBenih(),
    proyeksiBenih(22),
    listVarietas(),
    listKebun(),
    db
      .select({ m: s.benihMutasi, kode: s.benihBatch.kode, kebun: s.kebun.nama })
      .from(s.benihMutasi)
      .innerJoin(s.benihBatch, eq(s.benihBatch.id, s.benihMutasi.batchId))
      .leftJoin(s.kebun, eq(s.kebun.id, s.benihMutasi.kebunId))
      .orderBy(desc(s.benihMutasi.createdAt))
      .limit(40),
  ]);
  const hariIni = today();
  const adaStok = stok.filter((b) => b.stokGram > 0.0005);
  const weeks = proyeksi[0]?.perMinggu.map((p) => p.minggu) ?? [];

  return (
    <>
      <PageHeader title="Stok benih" sub="Stok per batch dalam gram, dengan konversi ke butir per varietas. Batch diurutkan dari yang harus dipakai dulu (kedaluwarsa, lalu tanggal beli)." />

      <Section title="Proyeksi 5 bulan ke depan">
        {proyeksi.length === 0 ? <Empty>Belum ada stok atau rencana yang disetujui.</Empty> : (
          <>
            <div className="table-wrap">
              <table className="tbl text-xs">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-surface-2">Varietas</th>
                    <th className="text-right">Stok kini</th>
                    {weeks.filter((_, i) => i % 2 === 0).map((w) => <th key={w} className="text-right">{fmtShort(w)}</th>)}
                    <th>Pesan paling lambat</th>
                  </tr>
                </thead>
                <tbody>
                  {proyeksi.map((p) => {
                    const pesan = p.kurangMulai ? addDays(p.kurangMulai, -7 * LEAD_MINGGU) : null;
                    return (
                      <tr key={p.varietasId}>
                        <td className="sticky left-0 z-10 bg-surface font-medium whitespace-nowrap">{p.nama}</td>
                        <td className="text-right">{num(p.stokGram, 1)} g</td>
                        {p.perMinggu.filter((_, i) => i % 2 === 0).map((c) => (
                          <td key={c.minggu} className={clsx("text-right", c.saldoGram < 0 && "font-medium text-bad")}>{num(c.saldoGram, 1)}</td>
                        ))}
                        <td className="whitespace-nowrap">
                          {pesan ? (
                            <Pill tone={diffDays(pesan, hariIni) < 0 ? "bad" : "warn"}>{diffDays(pesan, hariIni) < 0 ? "Sudah lewat — " : ""}{fmtDate(pesan)}</Pill>
                          ) : <span className="text-ok">Cukup</span>}
                          {p.tanpaKonversi ? <div className="text-muted">{p.tanpaKonversi} kebutuhan belum terhitung (gram kosong)</div> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted">Saldo gram per 2 minggu setelah dikurangi kebutuhan semai/tanam dari rencana yang disetujui. Tanggal pesan = minggu stok habis − {LEAD_MINGGU} minggu waktu kirim.</p>
          </>
        )}
      </Section>

      <Section title={`Batch tersedia (${adaStok.length})`}>
        {adaStok.length === 0 ? <Empty>Belum ada stok. Masukkan saldo awal dari hitung fisik tiga kulkas.</Empty> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Urutan pakai</th><th>Batch</th><th>Varietas</th><th>Lokasi</th><th>Beli</th><th>Sumber</th><th>Kedaluwarsa</th><th className="text-right">Stok</th></tr></thead>
              <tbody>
                {adaStok.map((b, i) => {
                  const exp = b.kedaluwarsa ? diffDays(b.kedaluwarsa, hariIni) : null;
                  return (
                    <tr key={b.id}>
                      <td>{i + 1}</td>
                      <td className="font-medium">{b.kode}</td>
                      <td>{b.komoditas} · {b.varietas}</td>
                      <td>{b.lokasi ?? <Belum />}</td>
                      <td className="whitespace-nowrap">{b.tanggalBeli ? fmtDate(b.tanggalBeli) : <Belum />}</td>
                      <td>{b.sumber ?? <Belum />}</td>
                      <td className="whitespace-nowrap">
                        {b.kedaluwarsa ? fmtDate(b.kedaluwarsa) : <Belum />}
                        {exp != null && exp < 0 ? <> <Pill tone="bad">kedaluwarsa</Pill></> : exp != null && exp < 60 ? <> <Pill tone="warn">{exp} hari lagi</Pill></> : null}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        {num(b.stokGram, 2)} g
                        <div className="text-xs text-muted">{b.butirPerGram ? `≈ ${num(b.stokGram * b.butirPerGram, 0)} butir` : "konversi butir belum diisi"}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="h2 mb-3">Tambah batch / saldo awal</h2>
          <ActionForm action={tambahBatchBenih} submit="Simpan batch">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kode batch"><input name="kode" className="input" required placeholder="mis. BRC-2611-A" /></Field>
              <Field label="Varietas">
                <select name="varietasId" className="input" required>{vars.map((v) => <option key={v.v.id} value={v.v.id}>{namaVarietas(v)}</option>)}</select>
              </Field>
              <Field label="Jumlah"><input name="jumlah" inputMode="decimal" className="input" required /></Field>
              <Field label="Satuan">
                <select name="satuan" className="input"><option value="gram">gram</option><option value="butir">butir</option><option value="ons">ons</option><option value="paket">paket (repack)</option></select>
              </Field>
              <Field label="Gram per paket" hint="Wajib jika satuan paket"><input name="gramPerPaket" inputMode="decimal" className="input" /></Field>
              <Field label="Lokasi">
                <select name="lokasi" className="input"><option>Kulkas 1</option><option>Kulkas 2</option><option>Kulkas 3</option><option value="">Lainnya</option></select>
              </Field>
              <Field label="Tanggal beli"><input type="date" name="tanggalBeli" className="input" /></Field>
              <Field label="Kedaluwarsa"><input type="date" name="kedaluwarsa" className="input" /></Field>
              <Field label="Sumber / pemasok" className="col-span-2"><input name="sumber" className="input" /></Field>
              <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="saldoAwal" /> Ini saldo awal dari hitung fisik</label>
            </div>
          </ActionForm>
        </div>
        <div className="card p-4">
          <h2 className="h2 mb-3">Catat pemakaian / penyesuaian</h2>
          <ActionForm action={mutasiBenih} submit="Catat">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jenis">
                <select name="jenis" className="input">
                  <option value="mitra">Diambil mitra</option>
                  <option value="semai">Semai (di luar rencana)</option>
                  <option value="tanam">Tanam/tebar (di luar rencana)</option>
                  <option value="rusak">Rusak / dibuang</option>
                  <option value="penyesuaian">Penyesuaian hitung fisik (+/−)</option>
                </select>
              </Field>
              <Field label="Tanggal"><input type="date" name="tanggal" defaultValue={hariIni} className="input" /></Field>
              <Field label="Varietas" hint="Tanpa batch → otomatis FEFO">
                <select name="varietasId" className="input"><option value="">—</option>{vars.map((v) => <option key={v.v.id} value={v.v.id}>{namaVarietas(v)}</option>)}</select>
              </Field>
              <Field label="Atau batch tertentu">
                <select name="batchId" className="input"><option value="">—</option>{adaStok.map((b) => <option key={b.id} value={b.id}>{b.kode} ({num(b.stokGram, 1)} g)</option>)}</select>
              </Field>
              <Field label="Jumlah"><input name="jumlah" inputMode="decimal" className="input" required /></Field>
              <Field label="Satuan">
                <select name="satuan" className="input"><option value="gram">gram</option><option value="butir">butir</option><option value="ons">ons</option></select>
              </Field>
              <Field label="Mitra (jika diambil mitra)">
                <select name="kebunId" className="input"><option value="">—</option>{kebun.filter((k) => k.jenis === "mitra").map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
              </Field>
              <Field label="Catatan"><input name="catatan" className="input" /></Field>
            </div>
          </ActionForm>
        </div>
      </div>

      <Section title="Mutasi terakhir">
        <div className="table-wrap mt-6">
          <table className="tbl">
            <thead><tr><th>Tanggal</th><th>Batch</th><th>Jenis</th><th className="text-right">Gram</th><th>Mitra</th><th>Catatan</th></tr></thead>
            <tbody>
              {mutasi.map(({ m, kode, kebun: kb }) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{fmtDate(m.tanggal)}</td>
                  <td>{kode}</td>
                  <td>{m.jenis.replace("_", " ")}</td>
                  <td className={clsx("text-right", m.gram < 0 ? "text-bad" : "text-ok")}>{m.gram > 0 ? "+" : ""}{num(m.gram, 2)}</td>
                  <td>{kb ?? "—"}</td>
                  <td>{m.catatan ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
