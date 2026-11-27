import clsx from "clsx";
import { gridPermintaan, listVarietas, namaVarietas, sinkronisasiBulanan } from "@/lib/queries";
import { fmtShort, isoWeek, mondayOf, today } from "@/lib/dates";
import { num, pct } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageHeader, Section, Stat, Empty } from "@/components/ui";
import { simpanPermintaan } from "../../actions/rencana";

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export default async function PermintaanPage() {
  const [grid, sync, vars] = await Promise.all([gridPermintaan(8, 10), sinkronisasiBulanan(4), listVarietas()]);
  const depan = grid.weeks.filter((w) => w >= grid.mingguIni);
  const kurangDepan = grid.rows.reduce((a, r) => a + r.sel.filter((c) => !c.lalu).reduce((x, c) => x + (c.kurang ?? 0), 0), 0);
  const varKurang = grid.rows.filter((r) => r.sel.some((c) => !c.lalu && (c.kurang ?? 0) > 0)).length;
  const lastSync = sync.at(-1);

  return (
    <>
      <PageHeader
        title="Permintaan & kekurangan"
        sub="Minggu lalu: order dibanding realisasi (kg layak jual diterima). Minggu depan: order dibanding proyeksi pasokan dari tanaman aktif dan rencana yang disetujui, supaya kekurangan terlihat sebelum tanam."
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Kekurangan 10 minggu ke depan" value={`${num(kurangDepan, 0)} kg`} tone={kurangDepan > 0 ? "bad" : "ok"} note={`${varKurang} varietas kurang`} />
        <Stat label="Sinkronisasi bulan ini" value={pct(lastSync?.persen)} tone={lastSync?.persen != null && lastSync.persen >= 0.9 ? "ok" : "warn"} note="Target ±90%" />
        {sync.slice(-3, -1).reverse().map((s2) => (
          <Stat key={s2.bulan} label={`Sinkronisasi ${BULAN[Number(s2.bulan.slice(5)) - 1]} ${s2.bulan.slice(0, 4)}`} value={pct(s2.persen)} note={`${num(s2.terpenuhi, 0)} / ${num(s2.order, 0)} kg`} />
        ))}
      </div>

      <Section title="Per minggu">
        {grid.rows.length === 0 ? <Empty>Belum ada order. Tambahkan order di bawah.</Empty> : (
          <div className="table-wrap">
            <table className="tbl text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-surface-2">Varietas</th>
                  {grid.weeks.map((w) => (
                    <th key={w} className={clsx("text-right", w === grid.mingguIni && "text-accent")}>
                      M{isoWeek(w)}<div className="font-normal normal-case">{fmtShort(w)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.rows.map((r) => (
                  <tr key={r.varietasId}>
                    <td className="sticky left-0 z-10 bg-surface font-medium whitespace-nowrap">{r.nama}</td>
                    {r.sel.map((c) => (
                      <td key={c.minggu} className={clsx("text-right whitespace-nowrap", c.minggu === grid.mingguIni && "bg-accent-soft")}>
                        <div title="Order">{c.order == null ? <span className="text-muted">–</span> : num(c.order)}</div>
                        <div className="text-muted" title={c.lalu ? "Realisasi layak jual" : "Proyeksi pasokan"}>
                          {c.lalu ? (c.realisasi == null ? <span className="belum">belum</span> : num(c.realisasi)) : `~${num(c.proyeksi, 0)}`}
                        </div>
                        {c.kurang ? <div className="font-medium text-bad">−{num(c.kurang)}</div> : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Tiap sel: baris 1 order kg · baris 2 realisasi (minggu lalu) atau ~proyeksi (minggu ini dan depan) · merah = kekurangan. Proyeksi = jumlah bedeng × hasil kg/bedeng/minggu (aktual bila data cukup).
        </p>
      </Section>

      <Section title="Tambah / ubah order mingguan">
        <div className="card max-w-3xl p-4">
          <ActionForm action={simpanPermintaan} submit="Simpan order">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Varietas" className="col-span-2">
                <select name="varietasId" className="input" required>
                  {vars.map((v) => <option key={v.v.id} value={v.v.id}>{namaVarietas(v)}</option>)}
                </select>
              </Field>
              <Field label="Minggu (tanggal mana pun)"><input type="date" name="minggu" defaultValue={mondayOf(today())} className="input" required /></Field>
              <Field label="Kg order"><input name="kgOrder" inputMode="decimal" className="input" required /></Field>
              <Field label="Ulangi untuk (minggu)" hint="Isi >1 untuk order rutin"><input name="ulang" inputMode="numeric" defaultValue={1} className="input" /></Field>
              <Field label="Catatan" className="col-span-2 sm:col-span-3"><input name="catatan" className="input" /></Field>
            </div>
          </ActionForm>
        </div>
        <p className="mt-2 text-xs text-muted">Minggu dihitung Senin–Minggu. Order yang sudah ada di minggu yang sama akan diganti. {depan.length} minggu ke depan ditampilkan.</p>
      </Section>
    </>
  );
}
