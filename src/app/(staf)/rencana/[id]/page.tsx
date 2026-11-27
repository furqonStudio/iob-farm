import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { hasilVarietas, kebutuhanBenihTerjadwal, listBedeng, stokBenih } from "@/lib/queries";
import { fmtDate, today } from "@/lib/dates";
import { num } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { Field, Kg, PageHeader, Pill, Section, Stat, Belum } from "@/components/ui";
import { tanamBatch, ubahStatusRencana } from "../../../actions/rencana";

export default async function RencanaDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const db = await getDb();
  const [row] = await db
    .select({ r: s.rencanaTanam, v: s.varietas, k: s.komoditas })
    .from(s.rencanaTanam)
    .innerJoin(s.varietas, eq(s.varietas.id, s.rencanaTanam.varietasId))
    .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId))
    .where(eq(s.rencanaTanam.id, id));
  if (!row) notFound();
  const { r, v, k } = row;
  const [batches, bedeng, stok, butuhLain, hasil] = await Promise.all([
    db.select().from(s.rencanaBatch).where(eq(s.rencanaBatch.rencanaId, id)).orderBy(asc(s.rencanaBatch.urutan)),
    listBedeng(),
    stokBenih(),
    kebutuhanBenihTerjadwal(),
    hasilVarietas(v.id),
  ]);
  const kosong = bedeng.filter((b) => b.status === "kosong");
  const akanSelesai = bedeng.filter((b) => b.status === "perlu_bongkar");
  const stokVar = stok.filter((b) => b.varietasId === v.id).reduce((a, b) => a + Math.max(0, b.stokGram), 0);
  const aktifBatches = batches.filter((b) => b.status !== "batal" && b.status !== "ditanam");
  const butuhIni = aktifBatches.filter((b) => b.status === "rencana").reduce((a, b) => a + (b.benihGram ?? 0), 0);
  const butuhRencanaLain = butuhLain.filter((x) => x.varietasId === v.id && x.rencanaId !== id).reduce((a, x) => a + (x.benihGram ?? 0), 0);
  const sisa = stokVar - butuhRencanaLain - butuhIni;
  const bedengPerBatch = batches[0]?.jumlahBedeng ?? 0;
  const tanpaGram = aktifBatches.some((b) => b.benihGram == null);
  const hariIni = today();

  const byKebun = new Map<string, typeof kosong>();
  for (const b of kosong) byKebun.set(b.kebunNama, [...(byKebun.get(b.kebunNama) ?? []), b]);

  return (
    <>
      <PageHeader
        title={`Rencana ${k.nama} · ${v.nama}`}
        sub={<>Panen mulai {fmtDate(r.mulaiPanen)} selama {r.jumlahMinggu} minggu · target <Kg v={r.targetKgMinggu} />/minggu ({r.metodeTarget === "manual" ? "manual" : `rata-rata ${r.metodeTarget.slice(3)} minggu`}) · <Pill tone={r.status === "disetujui" ? "ok" : r.status === "batal" ? "bad" : "muted"}>{r.status}</Pill></>}
        actions={<Link href="/rencana" className="btn">Kembali</Link>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Hasil per bedeng dipakai" value={`${num(r.hasilPerBedeng, 2)} kg`} note={<>Sumber: {r.sumberHasil}. Acuan {hasil.acuan == null ? "belum diisi" : `${num(hasil.acuan, 2)} kg`} · aktual {hasil.aktual.nilai == null ? "belum ada data" : `${num(hasil.aktual.nilai, 2)} kg (${hasil.aktual.n} bedeng-minggu)`}</>} />
        <Stat label="Bedeng per batch" value={bedengPerBatch} note={`${batches.length} batch bertahap`} />
        <Stat label="Bedeng kosong saat ini" value={kosong.length} tone={kosong.length < bedengPerBatch ? "bad" : "ok"} note={akanSelesai.length ? `${akanSelesai.length} bedeng menunggu dicatat bongkar` : undefined} />
        <Stat
          label="Benih setelah rencana ini"
          value={`${num(sisa, 1)} g`}
          tone={sisa < 0 ? "bad" : "ok"}
          note={<>Stok {num(stokVar, 1)} g − rencana lain {num(butuhRencanaLain, 1)} g − rencana ini {num(butuhIni, 1)} g{tanpaGram ? " · sebagian belum bisa dihitung (konversi butir/gram kosong)" : ""}</>}
        />
      </div>

      {r.status === "draft" || r.status === "disetujui" ? (
        <div className="mb-6 flex flex-wrap gap-2">
          {r.status === "draft" ? (
            <ActionForm action={ubahStatusRencana} submit="Setujui rencana" resetOnOk={false}>
              <input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /><input type="hidden" name="status" value="disetujui" />
            </ActionForm>
          ) : (
            <ActionForm action={ubahStatusRencana} submit="Tandai selesai" resetOnOk={false}>
              <input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /><input type="hidden" name="status" value="selesai" />
            </ActionForm>
          )}
          <ActionForm action={ubahStatusRencana} submit="Batalkan rencana" danger resetOnOk={false}>
            <input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /><input type="hidden" name="status" value="batal" />
          </ActionForm>
        </div>
      ) : null}

      <Section title="Jadwal bertahap">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>#</th><th>Semai</th><th>Tanam</th><th>Mulai panen</th><th>Bedeng</th><th>Benih</th><th>Status</th></tr></thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td>{b.urutan}</td>
                  <td className="whitespace-nowrap">{r.caraSemai === "tebar" ? "Tebar langsung" : b.tanggalSemai ? fmtDate(b.tanggalSemai) : <Belum />}{b.tanggalSemai && b.tanggalSemai < hariIni && b.status === "rencana" ? <div className="text-xs text-bad">terlambat</div> : null}</td>
                  <td className="whitespace-nowrap">{fmtDate(b.tanggalTanam)}</td>
                  <td className="whitespace-nowrap">{fmtDate(b.mulaiPanen)}</td>
                  <td>{b.jumlahBedeng}</td>
                  <td className="whitespace-nowrap">{b.benihButir == null ? <Belum /> : <>{num(b.benihButir, 0)} butir</>}<div className="text-xs text-muted">{b.benihGram == null ? "gram belum bisa dihitung" : `${num(b.benihGram, 2)} g`}</div></td>
                  <td><Pill tone={b.status === "ditanam" ? "ok" : b.status === "batal" ? "bad" : b.status === "disemai" ? "info" : "muted"}>{b.status}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">
          Tiap batch menutup {v.lamaPanenMinggu ?? 1} minggu panen. Tanggal tanam = mulai panen − {v.umurPanenHari} hari. Benih = bedeng × {v.populasiPerBedeng ?? "?"} tanaman × (1 + {v.cadanganBenihPersen}% cadangan).
        </p>
      </Section>

      {r.status === "disetujui" ? (
        <Section title="Tanam ke bedeng">
          <p className="mb-3 text-sm text-muted">Hanya bedeng kosong (sudah dicatat bongkar) yang bisa dipilih.</p>
          <div className="grid gap-4 lg:grid-cols-2">
            {aktifBatches.map((b) => (
              <div key={b.id} className="card p-4">
                <div className="mb-2 font-medium">Batch {b.urutan} · tanam {fmtDate(b.tanggalTanam)} · {b.jumlahBedeng} bedeng</div>
                {kosong.length === 0 ? <p className="text-sm text-bad">Tidak ada bedeng kosong. Catat bongkar dulu.</p> : (
                  <ActionForm action={tanamBatch} submit="Catat tanam">
                    <input type="hidden" name="batchId" value={b.id} />
                    <Field label="Tanggal tanam"><input type="date" name="tanggal" defaultValue={b.tanggalTanam} className="input" /></Field>
                    <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                      {[...byKebun.entries()].map(([kebun, list]) => (
                        <fieldset key={kebun}>
                          <legend className="label">{kebun}</legend>
                          <div className="flex flex-wrap gap-2">
                            {list.map((bd) => (
                              <label key={bd.id} className="flex items-center gap-1 rounded border border-line px-2 py-1 text-sm">
                                <input type="checkbox" name="bedengId" value={bd.id} /> {bd.kode}
                              </label>
                            ))}
                          </div>
                        </fieldset>
                      ))}
                    </div>
                  </ActionForm>
                )}
              </div>
            ))}
          </div>
        </Section>
      ) : null}
    </>
  );
}
