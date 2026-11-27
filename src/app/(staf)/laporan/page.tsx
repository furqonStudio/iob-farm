import { desc, eq, inArray, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema as s } from "@/db";
import { listVarietas, namaVarietas } from "@/lib/queries";
import { fmtDate } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { Field, Kg, PageHeader, Pill, Section, Empty } from "@/components/ui";
import { reviewLaporan } from "../../actions/mitra";
import { JENIS_LABEL } from "@/lib/labels";


export default async function LaporanPage() {
  const db = await getDb();
  const pengirim = alias(s.users, "pengirim");
  const q = () =>
    db
      .select({ l: s.laporanMitra, kebun: s.kebun.nama, kode: s.bedeng.kode, pengirim: pengirim.nama, tanamVar: s.tanam.varietasId })
      .from(s.laporanMitra)
      .innerJoin(s.kebun, eq(s.kebun.id, s.laporanMitra.kebunId))
      .leftJoin(s.bedeng, eq(s.bedeng.id, s.laporanMitra.bedengId))
      .leftJoin(s.tanam, eq(s.tanam.id, s.laporanMitra.tanamId))
      .leftJoin(pengirim, eq(pengirim.id, s.laporanMitra.createdBy));
  const [antri, riwayat, vars] = await Promise.all([
    q().where(eq(s.laporanMitra.status, "menunggu")).orderBy(s.laporanMitra.createdAt),
    q().where(ne(s.laporanMitra.status, "menunggu")).orderBy(desc(s.laporanMitra.reviewedAt)).limit(50),
    listVarietas(),
  ]);
  const ids = antri.map((a) => a.l.id);
  const fotos = ids.length ? await db.select().from(s.foto).where(inArray(s.foto.laporanId, ids)) : [];
  const vName = new Map(vars.map((v) => [v.v.id, namaVarietas(v)]));

  return (
    <>
      <PageHeader title="Laporan mitra" sub="Laporan dari mitra plasma diperiksa di sini sebelum masuk rekap. Angka bisa dikoreksi sebelum disetujui; semua perubahan tercatat." />
      <Section title={`Menunggu pemeriksaan (${antri.length})`}>
        {antri.length === 0 ? <Empty>Tidak ada laporan yang menunggu.</Empty> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {antri.map(({ l, kebun, kode, pengirim: nm, tanamVar }) => {
              const d = l.data as Record<string, unknown>;
              return (
                <div key={l.id} className="card p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-medium"><Pill tone="info">{JENIS_LABEL[l.jenis]}</Pill> {kebun}{kode ? ` · ${kode}` : ""}</div>
                    <div className="text-xs text-muted">{fmtDate(l.tanggal)} · {nm}</div>
                  </div>
                  <dl className="mt-2 grid grid-cols-[120px_1fr] gap-x-3 gap-y-1 text-sm">
                    {tanamVar ? (<><dt className="text-muted">Tanaman</dt><dd>{vName.get(tanamVar)}</dd></>) : null}
                    {l.jenis === "panen" ? (<><dt className="text-muted">Berat</dt><dd><Kg v={d.beratKg as number | null} /></dd></>) : null}
                    {l.jenis === "cek_hidup" ? (<><dt className="text-muted">Hidup</dt><dd>{d.persenHidup == null ? <span className="belum">belum tercatat</span> : `${d.persenHidup}%`} · {String(d.tindakan)}</dd></>) : null}
                    {l.jenis === "permintaan_benih" ? (<><dt className="text-muted">Benih</dt><dd>{vName.get(Number(d.varietasId)) ?? "—"} · {String(d.jumlah ?? "?")} {String(d.satuan ?? "")}</dd></>) : null}
                    {d.catatan ? (<><dt className="text-muted">Catatan</dt><dd>{String(d.catatan)}</dd></>) : null}
                  </dl>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {fotos.filter((f) => f.laporanId === l.id).map((f) => (
                      <a key={f.id} href={`/api/foto/${f.id}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/foto/${f.id}`} alt="Foto laporan" className="h-20 w-20 rounded object-cover" />
                      </a>
                    ))}
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <ActionForm action={reviewLaporan} submit="Setujui" small>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="version" value={l.version} />
                      <input type="hidden" name="keputusan" value="setuju" />
                      {l.jenis === "panen" ? <Field label="Koreksi berat (opsional)"><input name="beratKg" inputMode="decimal" className="input" /></Field> : null}
                      {l.jenis === "cek_hidup" ? <Field label="Koreksi % hidup (opsional)"><input name="persenHidup" inputMode="numeric" className="input" /></Field> : null}
                      {l.jenis === "permintaan_benih" ? <p className="text-xs text-muted">Setelah disetujui, catat pengambilan benih di halaman Stok benih.</p> : null}
                    </ActionForm>
                    <ActionForm action={reviewLaporan} submit="Tolak" small danger>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="version" value={l.version} />
                      <input type="hidden" name="keputusan" value="tolak" />
                      <Field label="Alasan penolakan"><input name="catatanReview" className="input" /></Field>
                    </ActionForm>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>
      <Section title="Sudah diperiksa">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Tanggal</th><th>Mitra</th><th>Jenis</th><th>Bedeng</th><th>Status</th><th>Catatan pemeriksa</th></tr></thead>
            <tbody>
              {riwayat.map(({ l, kebun, kode }) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{fmtDate(l.tanggal)}</td>
                  <td>{kebun}</td>
                  <td>{JENIS_LABEL[l.jenis]}</td>
                  <td>{kode ?? "—"}</td>
                  <td><Pill tone={l.status === "disetujui" ? "ok" : "bad"}>{l.status}</Pill></td>
                  <td>{l.catatanReview ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
