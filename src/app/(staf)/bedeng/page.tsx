import Link from "next/link";
import { listBedeng, listKebun } from "@/lib/queries";
import { STATUS_LABEL, STATUS_URUT, type StatusBedeng } from "@/lib/domain";
import { fmtShort } from "@/lib/dates";
import { PageHeader, StatusPill, Empty } from "@/components/ui";
import clsx from "clsx";

export default async function BedengPage({ searchParams }: { searchParams: Promise<{ kebun?: string; status?: string; q?: string }> }) {
  const sp = await searchParams;
  const kebunId = sp.kebun ? Number(sp.kebun) : undefined;
  const [all, kebun] = await Promise.all([listBedeng({ kebunId }), listKebun()]);
  const q = (sp.q ?? "").trim().toLowerCase();
  const filtered = all.filter((b) => !q || b.kode.toLowerCase().includes(q) || b.tanaman.some((t) => t.varietas.toLowerCase().includes(q)));
  const status = (sp.status as StatusBedeng | undefined) ?? null;
  const counts = new Map<StatusBedeng, number>();
  for (const b of filtered) counts.set(b.status, (counts.get(b.status) ?? 0) + 1);
  const shown = status ? filtered.filter((b) => b.status === status) : filtered;
  const grup = STATUS_URUT.filter((st) => !status || st === status).map((st) => ({ st, list: shown.filter((b) => b.status === st) }));
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const m = { kebun: sp.kebun, status: sp.status, q: sp.q, ...o };
    for (const [k, v] of Object.entries(m)) if (v) p.set(k, v);
    return `/bedeng?${p}`;
  };

  return (
    <>
      <PageHeader title="Bedeng" sub="Semua bedeng kebun inti dan mitra, dikelompokkan menurut status. Bedeng yang belum dicatat bongkar tidak bisa dipakai rencana tanam baru." />
      <form className="mb-4 flex flex-wrap gap-2" action="/bedeng">
        <select name="kebun" defaultValue={sp.kebun ?? ""} className="input w-auto">
          <option value="">Semua kebun</option>
          {kebun.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
        </select>
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Cari kode bedeng atau tanaman" className="input w-64 max-w-full" />
        {sp.status ? <input type="hidden" name="status" value={sp.status} /> : null}
        <button className="btn">Terapkan</button>
      </form>
      <div className="mb-6 flex flex-wrap gap-2">
        <Link href={qs({ status: undefined })} className={clsx("btn btn-sm", !status && "border-accent text-accent")}>Semua ({filtered.length})</Link>
        {STATUS_URUT.map((st) => (
          <Link key={st} href={qs({ status: st })} className={clsx("btn btn-sm", status === st && "border-accent text-accent")}>
            {STATUS_LABEL[st]} ({counts.get(st) ?? 0})
          </Link>
        ))}
      </div>
      {shown.length === 0 ? <Empty>Tidak ada bedeng yang cocok.</Empty> : null}
      {grup.filter((g) => g.list.length).map((g) => (
        <section key={g.st} className="mb-6">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-medium"><StatusPill status={g.st} /> <span className="text-muted">{g.list.length} bedeng</span></h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {g.list.map((b) => (
              <Link key={b.id} href={`/bedeng/${b.id}`} className="card block p-3 hover:border-accent">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display font-semibold">{b.kode}</span>
                  <span className="truncate text-xs text-muted">{b.kebunNama}</span>
                </div>
                {b.tanaman.length ? (
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {b.tanaman.map((t) => (
                      <li key={t.id} className="flex justify-between gap-2">
                        <span className="truncate">{t.varietas}{t.peran !== "utama" ? <span className="text-muted"> ({t.peran})</span> : null}</span>
                        <span className="shrink-0 text-xs text-muted">{t.mulaiPanen ? `panen ${fmtShort(t.mulaiPanen)}` : ""}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-1 text-xs text-muted">{b.alasan}{b.porsiTerisi > 0 && b.porsiTerisi < 1 ? ` · terisi ${Math.round(b.porsiTerisi * 100)}%` : ""}</div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
