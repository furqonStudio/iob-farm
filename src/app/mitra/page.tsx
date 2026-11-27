import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireSession } from "@/lib/auth";
import { listBedeng, listVarietas, namaVarietas } from "@/lib/queries";
import { addDays, fmtDate, today } from "@/lib/dates";
import { JENIS_LABEL } from "@/lib/labels";
import { Kg, Pill, StatusPill, Empty } from "@/components/ui";
import { LaporanForm } from "./LaporanForm";

export default async function MitraHome() {
  const sess = await requireSession(["mitra"]);
  const kebunId = sess.kebunId;
  if (!kebunId) return <Empty>Akun Anda belum dikaitkan ke kebun. Hubungi admin IOB.</Empty>;
  const db = await getDb();
  const sejak = addDays(today(), -45);
  // Semua query di sini dibatasi kebun milik mitra yang login.
  const [bedeng, vars, hasil, laporan] = await Promise.all([
    listBedeng({ kebunId }),
    listVarietas(),
    db
      .select({ p: s.panen, kode: s.bedeng.kode, pen: s.penerimaan })
      .from(s.panen)
      .innerJoin(s.bedeng, eq(s.bedeng.id, s.panen.bedengId))
      .leftJoin(s.penerimaan, eq(s.penerimaan.panenId, s.panen.id))
      .where(and(eq(s.bedeng.kebunId, kebunId), gte(s.panen.tanggal, sejak)))
      .orderBy(desc(s.panen.tanggal)),
    db.select().from(s.laporanMitra).where(eq(s.laporanMitra.kebunId, kebunId)).orderBy(desc(s.laporanMitra.createdAt)).limit(15),
  ]);
  const vName = new Map(vars.map((v) => [v.v.id, namaVarietas(v)]));
  const perhatian = bedeng.filter((b) => ["perlu_cek_hidup", "perlu_dicek", "perlu_bongkar"].includes(b.status));
  const jadwal = bedeng.filter((b) => b.status === "siap_panen" || b.status === "segera");
  const aktif = bedeng.filter((b) => b.tanaman.length);
  const opts = bedeng.map((b) => ({ id: b.id, kode: b.kode, tanaman: b.tanaman.map((t) => ({ id: t.id, nama: t.varietas })) }));
  const totDiterima = hasil.reduce((a, r) => a + (r.pen?.beratDiterimaKg ?? 0), 0);
  const totReject = hasil.reduce((a, r) => a + (r.pen?.rejectKg ?? 0), 0);

  const Card = ({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) => (
    <section id={id} className="mb-6">
      <h2 className="h2 mb-2">{title}</h2>
      {children}
    </section>
  );

  return (
    <>
      <nav className="mb-5 flex gap-2 overflow-x-auto pb-1 text-sm">
        <a href="#lapor" className="btn btn-sm btn-primary">Kirim laporan</a>
        <a href="#jadwal" className="btn btn-sm">Jadwal panen</a>
        <a href="#hasil" className="btn btn-sm">Hasil penerimaan</a>
        <a href="#tanaman" className="btn btn-sm">Tanaman aktif</a>
      </nav>

      <Card title={`Perlu dicek (${perhatian.length})`}>
        {perhatian.length === 0 ? <p className="text-sm text-muted">Tidak ada bedeng yang perlu dicek.</p> : (
          <ul className="card divide-y divide-line">
            {perhatian.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                <div className="min-w-0"><span className="font-medium">{b.kode}</span> <span className="text-muted">{b.tanaman.map((t) => t.varietas).join(", ")}</span><div className="text-xs text-muted">{b.alasan}</div></div>
                <StatusPill status={b.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Jadwal panen" id="jadwal">
        {jadwal.length === 0 ? <p className="text-sm text-muted">Belum ada bedeng yang siap panen dalam 2 minggu.</p> : (
          <ul className="card divide-y divide-line">
            {jadwal.map((b) => (
              <li key={b.id} className="p-3 text-sm">
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{b.kode}</span><StatusPill status={b.status} /></div>
                {b.tanaman.map((t) => <div key={t.id} className="text-muted">{t.varietas} · panen {fmtDate(t.mulaiPanen)} – {fmtDate(t.akhirPanen)}</div>)}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Kirim laporan" id="lapor">
        <div className="card p-4">
          <LaporanForm bedeng={opts} varietas={vars.map((v) => ({ id: v.v.id, nama: namaVarietas(v) }))} />
        </div>
        {laporan.length ? (
          <ul className="mt-3 space-y-1 text-sm">
            {laporan.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2">
                <span className="text-muted">{fmtDate(l.tanggal)}</span> {JENIS_LABEL[l.jenis]}
                <Pill tone={l.status === "disetujui" ? "ok" : l.status === "ditolak" ? "bad" : "warn"}>{l.status === "menunggu" ? "menunggu diperiksa" : l.status}</Pill>
                {l.catatanReview ? <span className="text-xs text-muted">“{l.catatanReview}”</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <Card title="Hasil penerimaan 45 hari terakhir" id="hasil">
        <p className="mb-2 text-sm text-muted">Diterima <Kg v={totDiterima} /> · reject <Kg v={totReject} /></p>
        {hasil.length === 0 ? <Empty>Belum ada panen tercatat.</Empty> : (
          <ul className="space-y-2">
            {hasil.map(({ p, kode, pen }) => (
              <li key={p.id} className="card p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{vName.get(p.varietasId)}</span><span className="text-muted">{fmtDate(p.tanggal)} · {kode}</span></div>
                <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 sm:grid-cols-4">
                  <div><div className="label">Panen</div><Kg v={p.beratKg} /></div>
                  <div><div className="label">Diterima</div>{pen ? <Kg v={pen.beratDiterimaKg} /> : <span className="text-muted">belum disortir</span>}</div>
                  <div><div className="label">{pen?.gradeKg ? "Grade" : "Layak jual"}</div>{pen?.gradeKg ? Object.entries(pen.gradeKg).map(([g, kg]) => <div key={g}>G{g}: {kg} kg</div>) : pen ? <Kg v={pen.layakJualKg} /> : "—"}</div>
                  <div><div className="label">Reject</div>{pen ? <Kg v={pen.rejectKg} /> : "—"}</div>
                </div>
                {pen?.alasanReject ? <div className="mt-1 text-xs text-bad">Alasan reject: {pen.alasanReject}</div> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Tanaman aktif (${aktif.length} bedeng)`} id="tanaman">
        <ul className="card divide-y divide-line">
          {aktif.map((b) => (
            <li key={b.id} className="p-3 text-sm">
              <div className="flex items-center justify-between gap-2"><span className="font-medium">{b.kode}</span><StatusPill status={b.status} /></div>
              {b.tanaman.map((t) => <div key={t.id} className="text-muted">{t.varietas} ({t.peran}) · tanam {fmtDate(t.tanggalTanam)}{t.persenHidup != null ? ` · hidup ${t.persenHidup}%` : ""}</div>)}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
