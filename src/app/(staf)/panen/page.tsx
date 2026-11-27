import { and, desc, eq, gte, ilike, inArray, lte, type SQL } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { listBedeng, listVarietas, namaVarietas } from "@/lib/queries";
import { addDays, fmtDate, today } from "@/lib/dates";
import { Kg, PageHeader, Pill, Empty } from "@/components/ui";
import { PanenForm } from "./PanenForm";

type SP = { dari?: string; sampai?: string; bedeng?: string; varietas?: string; foto?: string };

export default async function PanenPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const db = await getDb();
  const dari = sp.dari || addDays(today(), -14);
  const sampai = sp.sampai || today();
  const [bedeng, vars] = await Promise.all([listBedeng(), listVarietas()]);
  const bedengOpts = bedeng.filter((b) => b.tanaman.length).map((b) => ({ id: b.id, kode: b.kode, tanaman: b.tanaman.map((t) => ({ id: t.id, nama: t.varietas })) }));

  const cond: SQL[] = [gte(s.panen.tanggal, dari), lte(s.panen.tanggal, sampai)];
  if (sp.bedeng) cond.push(ilike(s.bedeng.kode, `%${sp.bedeng}%`));
  if (sp.varietas) cond.push(eq(s.panen.varietasId, Number(sp.varietas)));
  const rows = await db
    .select({ p: s.panen, kode: s.bedeng.kode, kebun: s.kebun.nama, pen: s.penerimaan })
    .from(s.panen)
    .innerJoin(s.bedeng, eq(s.bedeng.id, s.panen.bedengId))
    .innerJoin(s.kebun, eq(s.kebun.id, s.bedeng.kebunId))
    .leftJoin(s.penerimaan, eq(s.penerimaan.panenId, s.panen.id))
    .where(and(...cond))
    .orderBy(desc(s.panen.tanggal), desc(s.panen.id))
    .limit(300);
  const ids = rows.map((r) => r.p.id);
  const fotos = ids.length ? await db.select().from(s.foto).where(inArray(s.foto.panenId, ids)) : [];
  const vName = new Map(vars.map((v) => [v.v.id, namaVarietas(v)]));
  const hanyaFoto = sp.foto === "1";
  const list = hanyaFoto ? rows.filter((r) => fotos.some((f) => f.panenId === r.p.id)) : rows;
  const total = list.reduce((a, r) => a + (r.p.beratKg ?? 0), 0);
  const belum = list.filter((r) => r.p.beratKg == null).length;

  return (
    <>
      <PageHeader title="Panen & foto timbang" sub="Catat panen sekali di sini, lengkap dengan foto timbang, supaya tidak perlu dicari lagi di WhatsApp." />
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <div className="card self-start p-4">
          <h2 className="h2 mb-3">Catat panen</h2>
          <PanenForm bedeng={bedengOpts} />
        </div>
        <div className="min-w-0">
          <form className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-6" action="/panen">
            <input type="date" name="dari" defaultValue={dari} className="input" aria-label="Dari tanggal" />
            <input type="date" name="sampai" defaultValue={sampai} className="input" aria-label="Sampai tanggal" />
            <input name="bedeng" defaultValue={sp.bedeng ?? ""} placeholder="Kode bedeng" className="input" />
            <select name="varietas" defaultValue={sp.varietas ?? ""} className="input">
              <option value="">Semua tanaman</option>
              {vars.map((v) => <option key={v.v.id} value={v.v.id}>{namaVarietas(v)}</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="foto" value="1" defaultChecked={hanyaFoto} /> Hanya berfoto</label>
            <button className="btn">Cari</button>
          </form>
          <p className="mb-3 text-sm text-muted">
            {list.length} catatan · total <Kg v={total} />{belum ? <> · <span className="text-warn">{belum} berat belum tercatat</span></> : null}
          </p>
          {list.length === 0 ? <Empty>Tidak ada panen pada rentang ini.</Empty> : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Tanggal</th><th>Bedeng</th><th>Tanaman</th><th>Berat panen</th><th>Diterima</th><th>Selisih</th><th>Foto</th></tr></thead>
                <tbody>
                  {list.map((r) => {
                    const f = fotos.filter((x) => x.panenId === r.p.id);
                    const selisih = r.p.beratKg != null && r.pen?.beratDiterimaKg != null ? r.p.beratKg - r.pen.beratDiterimaKg : null;
                    return (
                      <tr key={r.p.id}>
                        <td className="whitespace-nowrap">{fmtDate(r.p.tanggal)}</td>
                        <td className="whitespace-nowrap"><a className="text-accent underline" href={`/bedeng/${r.p.bedengId}`}>{r.kode}</a><div className="text-xs text-muted">{r.kebun}</div></td>
                        <td>{vName.get(r.p.varietasId)}{r.p.laporanId ? <> <Pill tone="info">dari mitra</Pill></> : null}</td>
                        <td><Kg v={r.p.beratKg} /></td>
                        <td>{r.pen ? <Kg v={r.pen.beratDiterimaKg} /> : <a href={`/penerimaan?panen=${r.p.id}`} className="text-xs text-accent underline">Sortir</a>}</td>
                        <td>{selisih == null ? "—" : <span className={Math.abs(selisih) > 0.2 ? "text-warn" : ""}><Kg v={selisih} digits={2} /></span>}</td>
                        <td>
                          <div className="flex gap-1">
                            {f.map((x) => (
                              <a key={x.id} href={`/api/foto/${x.id}`} target="_blank" rel="noreferrer">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={`/api/foto/${x.id}`} alt={`Foto timbang ${r.kode} ${r.p.tanggal}`} className="h-10 w-10 rounded object-cover" loading="lazy" />
                              </a>
                            ))}
                            {f.length === 0 ? <span className="belum">tanpa foto</span> : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
