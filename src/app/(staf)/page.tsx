import Link from "next/link";
import { gridPermintaan, jumlahLaporanMenunggu, listBedeng, proyeksiBenih, sinkronisasiBulanan } from "@/lib/queries";
import { STATUS_LABEL, STATUS_URUT } from "@/lib/domain";
import { fmtShort } from "@/lib/dates";
import { num, pct } from "@/lib/format";
import { PageHeader, Section, Stat, StatusPill } from "@/components/ui";

export default async function Ringkasan() {
  const [bedeng, grid, sync, benih, menunggu] = await Promise.all([
    listBedeng(),
    gridPermintaan(0, 6),
    sinkronisasiBulanan(2),
    proyeksiBenih(22),
    jumlahLaporanMenunggu(),
  ]);
  const counts = new Map<string, number>();
  for (const b of bedeng) counts.set(b.status, (counts.get(b.status) ?? 0) + 1);
  const kurang = grid.rows
    .map((r) => ({ nama: r.nama, sel: r.sel.filter((c) => (c.kurang ?? 0) > 0) }))
    .filter((r) => r.sel.length)
    .sort((a, b) => b.sel.reduce((x, c) => x + (c.kurang ?? 0), 0) - a.sel.reduce((x, c) => x + (c.kurang ?? 0), 0));
  const benihKurang = benih.filter((b) => b.kurangMulai);
  const last = sync.at(-1);

  return (
    <>
      <PageHeader title="Ringkasan" sub="Apa yang perlu ditindaklanjuti minggu ini." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sinkronisasi bulan ini" value={pct(last?.persen)} tone={last?.persen != null && last.persen >= 0.9 ? "ok" : "warn"} note="Order terpenuhi realisasi, target ±90%" />
        <Stat label="Varietas kurang 6 mgg ke depan" value={kurang.length} tone={kurang.length ? "bad" : "ok"} />
        <Stat label="Benih akan habis (5 bln)" value={benihKurang.length} tone={benihKurang.length ? "bad" : "ok"} />
        <Stat label="Laporan mitra menunggu" value={menunggu} tone={menunggu ? "warn" : undefined} />
      </div>

      <Section title="Status bedeng" actions={<Link href="/bedeng" className="btn btn-sm">Semua bedeng</Link>}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {STATUS_URUT.map((st) => (
            <Link key={st} href={`/bedeng?status=${st}`} className="card p-3 hover:border-accent">
              <StatusPill status={st} />
              <div className="mt-2 font-display text-2xl font-semibold tabular-nums">{counts.get(st) ?? 0}</div>
              <div className="sr-only">{STATUS_LABEL[st]}</div>
            </Link>
          ))}
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Kekurangan kg per minggu" actions={<Link href="/permintaan" className="btn btn-sm">Detail</Link>}>
          {kurang.length === 0 ? <p className="text-sm text-muted">Proyeksi pasokan menutup semua order 6 minggu ke depan.</p> : (
            <ul className="card divide-y divide-line">
              {kurang.slice(0, 8).map((r) => (
                <li key={r.nama} className="p-3 text-sm">
                  <div className="font-medium">{r.nama}</div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    {r.sel.map((c) => <span key={c.minggu} className="text-bad">{fmtShort(c.minggu)}: −{num(c.kurang)} kg</span>)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Benih perlu dipesan" actions={<Link href="/benih" className="btn btn-sm">Stok benih</Link>}>
          {benihKurang.length === 0 ? <p className="text-sm text-muted">Stok cukup untuk rencana yang disetujui.</p> : (
            <ul className="card divide-y divide-line">
              {benihKurang.map((b) => (
                <li key={b.varietasId} className="flex justify-between gap-2 p-3 text-sm">
                  <span className="font-medium">{b.nama}</span>
                  <span className="text-bad">habis minggu {fmtShort(b.kurangMulai!)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
