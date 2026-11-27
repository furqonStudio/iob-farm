import clsx from "clsx";
import { BELUM, num } from "@/lib/format";
import { STATUS_LABEL, type StatusBedeng } from "@/lib/domain";

export function Belum({ text = BELUM }: { text?: string }) {
  return <span className="belum">{text}</span>;
}

/** Tampilkan angka; null/undefined jadi "belum tercatat", bukan 0. */
export function Kg({ v, unit = "kg", digits = 1 }: { v: number | null | undefined; unit?: string; digits?: number }) {
  if (v === null || v === undefined || Number.isNaN(v)) return <Belum />;
  return (
    <span className="tabular-nums">
      {num(v, digits)}
      {unit ? <span className="text-muted"> {unit}</span> : null}
    </span>
  );
}

const STATUS_CLS: Record<StatusBedeng, string> = {
  siap_panen: "bg-accent-soft text-ok",
  segera: "bg-surface-2 text-info",
  tumbuh: "bg-surface-2 text-muted",
  perlu_cek_hidup: "bg-surface-2 text-warn",
  perlu_dicek: "bg-surface-2 text-warn",
  perlu_bongkar: "bg-surface-2 text-bad",
  kosong: "bg-surface-2 text-muted",
};
export function StatusPill({ status }: { status: StatusBedeng }) {
  return <span className={clsx("pill", STATUS_CLS[status])}>{STATUS_LABEL[status]}</span>;
}

export function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "ok" | "warn" | "bad" | "muted" | "info" }) {
  const cls = { ok: "bg-accent-soft text-ok", warn: "bg-surface-2 text-warn", bad: "bg-surface-2 text-bad", muted: "bg-surface-2 text-muted", info: "bg-surface-2 text-info" }[tone];
  return <span className={clsx("pill", cls)}>{children}</span>;
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="h1">{title}</h1>
        {sub ? <p className="mt-1 max-w-[70ch] text-sm text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Section({ title, id, children, actions }: { title: string; id?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section id={id} className="mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">{children}</div>;
}

export function Stat({ label, value, note, tone }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: "bad" | "warn" | "ok" }) {
  return (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className={clsx("font-display text-2xl font-semibold tabular-nums", tone === "bad" && "text-bad", tone === "warn" && "text-warn", tone === "ok" && "text-ok")}>{value}</div>
      {note ? <div className="mt-1 text-xs text-muted">{note}</div> : null}
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <label className={clsx("block min-w-0", className)}>
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}
