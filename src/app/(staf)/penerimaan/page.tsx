import { and, desc, eq, gte, isNull, isNotNull } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { rekapSortir } from "@/lib/queries";
import { addDays, fmtDate, today } from "@/lib/dates";
import { pct } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { Field, Kg, PageHeader, Section, Empty, Pill } from "@/components/ui";
import { simpanPenerimaan } from "../../actions/panen";

const baseSelect = {
  p: s.panen,
  kode: s.bedeng.kode,
  kebun: s.kebun.nama,
  varietas: s.varietas.nama,
  komoditas: s.komoditas.nama,
  grades: s.komoditas.grades,
  pakaiGrade: s.komoditas.pakaiGrade,
};

export default async function PenerimaanPage({ searchParams }: { searchParams: Promise<{ panen?: string; hari?: string }> }) {
  const sp = await searchParams;
  const db = await getDb();
  const hari = Number(sp.hari ?? 30);
  const sejak = addDays(today(), -hari);
  const q = () =>
    db
      .select({ ...baseSelect, pen: s.penerimaan })
      .from(s.panen)
      .innerJoin(s.bedeng, eq(s.bedeng.id, s.panen.bedengId))
      .innerJoin(s.kebun, eq(s.kebun.id, s.bedeng.kebunId))
      .innerJoin(s.varietas, eq(s.varietas.id, s.panen.varietasId))
      .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId))
      .leftJoin(s.penerimaan, eq(s.penerimaan.panenId, s.panen.id));
  const [antri, selesai, rekap] = await Promise.all([
    q().where(and(isNull(s.penerimaan.id), gte(s.panen.tanggal, addDays(today(), -60)))).orderBy(s.panen.tanggal).limit(100),
    q().where(and(isNotNull(s.penerimaan.id), gte(s.panen.tanggal, sejak))).orderBy(desc(s.panen.tanggal)).limit(200),
    rekapSortir(sejak),
  ]);
  const pilih = sp.panen ? [...antri, ...selesai].find((r) => r.p.id === Number(sp.panen)) : undefined;

  const alasan = new Map<string, number>();
  for (const r of selesai) if (r.pen?.rejectKg && r.pen.alasanReject) alasan.set(r.pen.alasanReject, (alasan.get(r.pen.alasanReject) ?? 0) + r.pen.rejectKg);

  return (
    <>
      <PageHeader title="Penerimaan & sortir" sub="Setiap panen punya dua catatan: berat panen dari kebun/mitra dan berat yang diterima pascapanen. Hasil sortir dilihat mitra di ponselnya." />
      {pilih ? (
        <div className="card mb-6 max-w-2xl p-4">
          <SortirForm r={pilih} />
        </div>
      ) : null}

      <Section title={`Menunggu sortir (${antri.length})`}>
        {antri.length === 0 ? <Empty>Semua panen 60 hari terakhir sudah disortir.</Empty> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {antri.map((r) => (
              <details key={r.p.id} className="card p-3" open={antri.length <= 2}>
                <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">{r.komoditas} · {r.varietas}</span>
                  <span className="text-sm text-muted">{fmtDate(r.p.tanggal)} · {r.kode} · {r.kebun} · <Kg v={r.p.beratKg} /></span>
                </summary>
                <div className="mt-3"><SortirForm r={r} /></div>
              </details>
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Rekap per sumber panen"
        actions={
          <form action="/penerimaan" className="flex gap-2">
            <select name="hari" defaultValue={String(hari)} className="input w-auto">
              <option value="7">7 hari</option><option value="30">30 hari</option><option value="90">90 hari</option>
            </select>
            <button className="btn btn-sm">Tampilkan</button>
          </form>
        }
      >
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Sumber</th><th>Panen</th><th>Diterima</th><th>Selisih</th><th>Layak jual</th><th>Reject</th><th>% reject</th><th>Belum disortir</th></tr></thead>
            <tbody>
              {rekap.map((r) => (
                <tr key={r.kebunId}>
                  <td className="font-medium">{r.kebun} <span className="text-xs text-muted">({r.jenis})</span></td>
                  <td><Kg v={r.panenKg} /></td>
                  <td><Kg v={r.diterimaKg} /></td>
                  <td>{r.panenKg != null && r.diterimaKg != null ? <Kg v={r.panenKg - r.diterimaKg} /> : "—"}</td>
                  <td><Kg v={r.layakKg} /></td>
                  <td><Kg v={r.rejectKg} /></td>
                  <td>{r.diterimaKg ? pct((r.rejectKg ?? 0) / r.diterimaKg) : "—"}</td>
                  <td>{r.belumSortir ? <Pill tone="warn">{r.belumSortir}</Pill> : "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {alasan.size ? (
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="text-muted">Alasan reject:</span>
            {[...alasan.entries()].sort((a, b) => b[1] - a[1]).map(([a, kg]) => <Pill key={a} tone="bad">{a} · {kg.toFixed(1)} kg</Pill>)}
          </div>
        ) : null}
      </Section>

      <Section title="Sudah disortir">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Tanggal</th><th>Bedeng</th><th>Tanaman</th><th>Panen</th><th>Diterima</th><th>Grade / layak jual</th><th>Reject</th><th></th></tr></thead>
            <tbody>
              {selesai.map((r) => (
                <tr key={r.p.id}>
                  <td className="whitespace-nowrap">{fmtDate(r.p.tanggal)}</td>
                  <td>{r.kode}<div className="text-xs text-muted">{r.kebun}</div></td>
                  <td>{r.komoditas} · {r.varietas}</td>
                  <td><Kg v={r.p.beratKg} /></td>
                  <td><Kg v={r.pen?.beratDiterimaKg} /></td>
                  <td>
                    {r.pen?.gradeKg ? Object.entries(r.pen.gradeKg).map(([g, kg]) => <div key={g} className="whitespace-nowrap">G{g}: {kg} kg</div>) : <Kg v={r.pen?.layakJualKg} />}
                  </td>
                  <td><Kg v={r.pen?.rejectKg} />{r.pen?.alasanReject ? <div className="text-xs text-muted">{r.pen.alasanReject}</div> : null}</td>
                  <td><a href={`/penerimaan?panen=${r.p.id}`} className="btn btn-sm">Ubah</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

type Row = {
  p: typeof s.panen.$inferSelect;
  pen: typeof s.penerimaan.$inferSelect | null;
  kode: string;
  komoditas: string;
  varietas: string;
  grades: string[];
  pakaiGrade: boolean;
};

function SortirForm({ r }: { r: Row }) {
  const pen = r.pen;
  return (
    <ActionForm action={simpanPenerimaan} resetOnOk={false} submit={pen ? "Simpan perubahan" : "Simpan sortir"}>
      <input type="hidden" name="panenId" value={r.p.id} />
      {pen ? (<><input type="hidden" name="id" value={pen.id} /><input type="hidden" name="version" value={pen.version} /></>) : null}
      <p className="mb-3 text-sm text-muted">{r.komoditas} · {r.varietas} · {r.kode} · panen {fmtDate(r.p.tanggal)} · berat panen <Kg v={r.p.beratKg} /></p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field label="Tanggal terima"><input type="date" name="tanggal" defaultValue={pen?.tanggal ?? today()} className="input" /></Field>
        <Field label="Berat diterima (kg)"><input name="beratDiterimaKg" inputMode="decimal" defaultValue={pen?.beratDiterimaKg ?? ""} className="input" /></Field>
        {r.pakaiGrade ? (
          r.grades.map((g) => (
            <Field key={g} label={`Grade ${g} (kg)`}>
              <input type="hidden" name="gradeNama" value={g} />
              <input name={`grade_${g}`} inputMode="decimal" defaultValue={pen?.gradeKg?.[g] ?? ""} className="input" />
            </Field>
          ))
        ) : (
          <Field label="Layak jual (kg)"><input name="layakJualKg" inputMode="decimal" defaultValue={pen?.layakJualKg ?? ""} className="input" /></Field>
        )}
        <Field label="Reject (kg)"><input name="rejectKg" inputMode="decimal" defaultValue={pen?.rejectKg ?? ""} className="input" /></Field>
        <Field label="Alasan reject" className="col-span-2">
          <input name="alasanReject" list="alasan-reject" defaultValue={pen?.alasanReject ?? ""} className="input" />
        </Field>
        <Field label="Catatan" className="col-span-2 sm:col-span-3"><input name="catatan" defaultValue={pen?.catatan ?? ""} className="input" /></Field>
      </div>
      <datalist id="alasan-reject">
        <option value="Busuk / layu" /><option value="Hama / berlubang" /><option value="Ukuran terlalu kecil" /><option value="Terlalu tua / berbunga" /><option value="Rusak saat angkut" /><option value="Kotor" />
      </datalist>
    </ActionForm>
  );
}
