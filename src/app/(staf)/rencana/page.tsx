import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { listVarietas, namaVarietas } from "@/lib/queries";
import { addDays, fmtDate, mondayOf, today } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { Field, Kg, PageHeader, Pill, Section, Empty } from "@/components/ui";
import { buatRencana } from "../../actions/rencana";

const TONE = { draft: "muted", disetujui: "ok", selesai: "info", batal: "bad" } as const;

export default async function RencanaPage() {
  const db = await getDb();
  const [vars, list] = await Promise.all([
    listVarietas(),
    db.select({ r: s.rencanaTanam, v: s.varietas, k: s.komoditas }).from(s.rencanaTanam)
      .innerJoin(s.varietas, eq(s.varietas.id, s.rencanaTanam.varietasId))
      .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId))
      .orderBy(desc(s.rencanaTanam.createdAt)).limit(100),
  ]);
  return (
    <>
      <PageHeader title="Rencana tanam" sub="Dari target kg per minggu, sistem menghitung kebutuhan bedeng, benih, dan jadwal semai/tanam bertahap, lalu membandingkannya dengan stok benih dan bedeng yang tersedia." />
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <div className="card self-start p-4">
          <h2 className="h2 mb-3">Buat rencana</h2>
          <ActionForm action={buatRencana} submit="Hitung rencana">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Varietas" className="col-span-2">
                <select name="varietasId" className="input" required>
                  {vars.map((v) => <option key={v.v.id} value={v.v.id}>{namaVarietas(v)}</option>)}
                </select>
              </Field>
              <Field label="Target kg/minggu dari" className="col-span-2">
                <select name="metodeTarget" className="input" defaultValue="avg8">
                  <option value="avg4">Rata-rata order 4 minggu terakhir</option>
                  <option value="avg8">Rata-rata order 8 minggu terakhir</option>
                  <option value="avg12">Rata-rata order 12 minggu terakhir</option>
                  <option value="manual">Isi manual</option>
                </select>
              </Field>
              <Field label="Target manual (kg)" hint="Dipakai jika memilih isi manual"><input name="targetManual" inputMode="decimal" className="input" /></Field>
              <Field label="Hasil/bedeng (opsional)" hint="Kosong = aktual/acuan"><input name="hasilManual" inputMode="decimal" className="input" /></Field>
              <Field label="Mulai panen (minggu)"><input type="date" name="mulaiPanen" defaultValue={addDays(mondayOf(today()), 70)} className="input" required /></Field>
              <Field label="Lama pasokan (minggu)"><input name="jumlahMinggu" inputMode="numeric" defaultValue={12} className="input" required /></Field>
              <Field label="Cara" className="col-span-2">
                <select name="caraSemai" className="input">
                  <option value="semai">Semai dulu (masuk daftar semai)</option>
                  <option value="tebar">Tebar langsung</option>
                </select>
              </Field>
              <Field label="Catatan" className="col-span-2"><input name="catatan" className="input" /></Field>
            </div>
          </ActionForm>
        </div>
        <Section title="Daftar rencana">
          {list.length === 0 ? <Empty>Belum ada rencana.</Empty> : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Varietas</th><th>Mulai panen</th><th>Minggu</th><th>Target</th><th>Hasil/bedeng</th><th>Status</th></tr></thead>
                <tbody>
                  {list.map(({ r, v, k }) => (
                    <tr key={r.id}>
                      <td><Link href={`/rencana/${r.id}`} className="font-medium text-accent underline">{k.nama} · {v.nama}</Link></td>
                      <td className="whitespace-nowrap">{fmtDate(r.mulaiPanen)}</td>
                      <td>{r.jumlahMinggu}</td>
                      <td className="whitespace-nowrap"><Kg v={r.targetKgMinggu} />/mgg</td>
                      <td className="whitespace-nowrap"><Kg v={r.hasilPerBedeng} digits={2} /> <span className="text-xs text-muted">({r.sumberHasil})</span></td>
                      <td><Pill tone={TONE[r.status]}>{r.status}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
