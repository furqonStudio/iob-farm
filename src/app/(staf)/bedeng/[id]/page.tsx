import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { listBedeng, listVarietas, namaVarietas } from "@/lib/queries";
import { fmtDate, today } from "@/lib/dates";
import { ActionForm } from "@/components/ActionForm";
import { Field, Kg, PageHeader, Pill, StatusPill, Belum } from "@/components/ui";
import { aksiBongkar, aksiCekHidup, aksiTanam, aksiTutupSiklus } from "../../../actions/bedeng";
import { PanenForm } from "../../panen/PanenForm";

export default async function BedengDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const db = await getDb();
  const [b] = await db.select().from(s.bedeng).where(eq(s.bedeng.id, id));
  if (!b) notFound();
  const [view] = (await listBedeng({ kebunId: b.kebunId })).filter((x) => x.id === id);
  const vars = await listVarietas();
  const vName = new Map(vars.map((v) => [v.v.id, namaVarietas(v)]));

  const tanamAll = await db.select().from(s.tanam).where(eq(s.tanam.bedengId, id)).orderBy(desc(s.tanam.tanggalTanam));
  const tIds = tanamAll.map((t) => t.id);
  const [cek, panen] = await Promise.all([
    tIds.length ? db.select().from(s.cekHidup).where(inArray(s.cekHidup.tanamId, tIds)) : Promise.resolve([]),
    db.select().from(s.panen).where(eq(s.panen.bedengId, id)).orderBy(desc(s.panen.tanggal)),
  ]);
  const pIds = panen.map((p) => p.id);
  const fotos = pIds.length ? await db.select().from(s.foto).where(inArray(s.foto.panenId, pIds)) : [];
  const pen = pIds.length ? await db.select().from(s.penerimaan).where(inArray(s.penerimaan.panenId, pIds)) : [];
  const penMap = new Map(pen.map((p) => [p.panenId, p]));

  type Ev = { tgl: string; jenis: string; isi: React.ReactNode; key: string };
  const ev: Ev[] = [];
  for (const t of tanamAll) {
    ev.push({ key: `t${t.id}`, tgl: t.tanggalTanam, jenis: "Tanam", isi: <>{vName.get(t.varietasId)} · {t.peran}{t.jumlahTanaman ? ` · ${t.jumlahTanaman} tanaman` : ""}{t.porsiBedeng < 1 ? ` · ${Math.round(t.porsiBedeng * 100)}% bedeng` : ""}</> });
    if (t.tanggalSelesai) ev.push({ key: `s${t.id}`, tgl: t.tanggalSelesai, jenis: t.alasanSelesai === "bongkar" ? "Bongkar" : "Tutup siklus", isi: <>{vName.get(t.varietasId)} · {t.alasanSelesai?.replace("_", " ")}</> });
  }
  for (const c of cek) ev.push({ key: `c${c.id}`, tgl: c.tanggal, jenis: "Cek hidup", isi: <>{vName.get(tanamAll.find((t) => t.id === c.tanamId)?.varietasId ?? 0)} · hidup {c.persenHidup ?? "?"}% · {c.tindakan}{c.catatan ? ` · ${c.catatan}` : ""}</> });
  for (const p of panen) {
    const pe = penMap.get(p.id);
    ev.push({
      key: `p${p.id}`,
      tgl: p.tanggal,
      jenis: "Panen",
      isi: (
        <div>
          {vName.get(p.varietasId)} · <Kg v={p.beratKg} />
          {pe ? <> · diterima <Kg v={pe.beratDiterimaKg} />, reject <Kg v={pe.rejectKg} /></> : <span className="text-muted"> · belum disortir</span>}
          <div className="mt-1 flex flex-wrap gap-1">
            {fotos.filter((f) => f.panenId === p.id).map((f) => (
              <a key={f.id} href={`/api/foto/${f.id}`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/foto/${f.id}`} alt={`Foto timbang ${p.tanggal}`} className="h-14 w-14 rounded object-cover" />
              </a>
            ))}
          </div>
        </div>
      ),
    });
  }
  ev.sort((a, b2) => b2.tgl.localeCompare(a.tgl));
  const aktif = tanamAll.filter((t) => t.status === "aktif");
  const hariIni = today();

  return (
    <>
      <PageHeader
        title={`Bedeng ${b.kode}`}
        sub={<>{view?.kebunNama} · {view ? <StatusPill status={view.status} /> : null} <span className="ml-1">{view?.alasan}</span></>}
        actions={<Link href="/bedeng" className="btn">Kembali</Link>}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <section>
            <h2 className="h2 mb-2">Tanaman aktif</h2>
            {aktif.length === 0 ? (
              <p className="text-sm text-muted">Bedeng kosong dan siap dipakai.</p>
            ) : (
              <div className="space-y-3">
                {aktif.map((t) => {
                  const info = view?.tanaman.find((x) => x.id === t.id);
                  return (
                    <div key={t.id} className="card p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="font-medium">{vName.get(t.varietasId)} <Pill>{t.peran}</Pill></div>
                        <div className="text-xs text-muted">Tanam {fmtDate(t.tanggalTanam)} · panen {info?.mulaiPanen ? `${fmtDate(info.mulaiPanen)} – ${fmtDate(info.akhirPanen)}` : <Belum />}</div>
                      </div>
                      <div className="mt-3 grid gap-4 md:grid-cols-2">
                        <ActionForm action={aksiCekHidup} submit="Catat cek hidup" small>
                          <input type="hidden" name="bedengId" value={id} />
                          <input type="hidden" name="tanamId" value={t.id} />
                          <div className="grid grid-cols-2 gap-2">
                            <Field label="Tanggal"><input type="date" name="tanggal" defaultValue={hariIni} className="input" /></Field>
                            <Field label="% hidup"><input name="persenHidup" inputMode="numeric" className="input" /></Field>
                            <Field label="Tindakan">
                              <select name="tindakan" className="input"><option value="lanjut">Lanjut</option><option value="sulam">Sulam</option><option value="bongkar">Bongkar</option></select>
                            </Field>
                            <Field label="Catatan"><input name="catatan" className="input" /></Field>
                          </div>
                        </ActionForm>
                        <ActionForm action={aksiTutupSiklus} submit="Tutup siklus" small danger>
                          <input type="hidden" name="bedengId" value={id} />
                          <input type="hidden" name="tanamId" value={t.id} />
                          <input type="hidden" name="version" value={t.version} />
                          <p className="mb-2 text-xs text-muted">Tutup lebih awal jika panen habis atau tanaman rusak.</p>
                          <div className="grid grid-cols-2 gap-2">
                            <Field label="Tanggal"><input type="date" name="tanggal" defaultValue={hariIni} className="input" /></Field>
                            <Field label="Alasan">
                              <select name="alasan" className="input"><option value="panen_habis">Panen habis</option><option value="rusak">Rusak</option><option value="bongkar">Bongkar</option></select>
                            </Field>
                          </div>
                        </ActionForm>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          <section>
            <h2 className="h2 mb-2">Riwayat</h2>
            <ol className="card divide-y divide-line">
              {ev.length === 0 ? <li className="p-3 text-sm text-muted">Belum ada catatan.</li> : null}
              {ev.map((e) => (
                <li key={e.key} className="grid grid-cols-[90px_1fr] gap-3 p-3 text-sm sm:grid-cols-[110px_110px_1fr]">
                  <span className="tabular-nums text-muted">{fmtDate(e.tgl)}</span>
                  <span className="font-medium">{e.jenis}</span>
                  <span className="col-span-2 min-w-0 sm:col-span-1">{e.isi}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div className="space-y-4">
          <div className="card p-4">
            <h2 className="h2 mb-2">Catat panen</h2>
            <PanenForm bedeng={[{ id, kode: b.kode, tanaman: (view?.tanaman ?? []).map((t) => ({ id: t.id, nama: t.varietas })) }]} />
          </div>
          <div className="card p-4">
            <h2 className="h2 mb-2">Tanam</h2>
            <ActionForm action={aksiTanam} submit="Catat tanam">
              <input type="hidden" name="bedengId" value={id} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="Varietas" className="col-span-2">
                  <select name="varietasId" className="input" required>
                    {vars.map((v) => <option key={v.v.id} value={v.v.id}>{namaVarietas(v)}</option>)}
                  </select>
                </Field>
                <Field label="Peran">
                  <select name="peran" className="input"><option value="utama">Utama</option><option value="sulam">Sulam</option><option value="selip">Selip</option></select>
                </Field>
                <Field label="Tanggal"><input type="date" name="tanggal" defaultValue={hariIni} className="input" /></Field>
                <Field label="Jumlah tanaman"><input name="jumlahTanaman" inputMode="numeric" className="input" /></Field>
                <Field label="Porsi bedeng" hint="1 = penuh, 0,5 = setengah"><input name="porsi" inputMode="decimal" defaultValue="1" className="input" /></Field>
              </div>
            </ActionForm>
          </div>
          {aktif.length ? (
            <div className="card p-4">
              <h2 className="h2 mb-1">Bongkar bedeng</h2>
              <p className="mb-2 text-xs text-muted">Menutup semua tanaman aktif. Setelah dicatat, bedeng bisa dipakai rencana tanam baru.</p>
              <ActionForm action={aksiBongkar} submit="Catat bongkar" danger>
                <input type="hidden" name="bedengId" value={id} />
                <Field label="Tanggal bongkar"><input type="date" name="tanggal" defaultValue={hariIni} className="input" /></Field>
              </ActionForm>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
