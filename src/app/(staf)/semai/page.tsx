import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { addDays, fmtDate, mondayOf, today } from "@/lib/dates";
import { num } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageHeader, Pill, Empty, Belum } from "@/components/ui";
import { tandaiSemai } from "../../actions/rencana";
import Link from "next/link";

export default async function SemaiPage() {
  const db = await getDb();
  const rows = await db
    .select({ b: s.rencanaBatch, r: s.rencanaTanam, v: s.varietas, k: s.komoditas })
    .from(s.rencanaBatch)
    .innerJoin(s.rencanaTanam, eq(s.rencanaTanam.id, s.rencanaBatch.rencanaId))
    .innerJoin(s.varietas, eq(s.varietas.id, s.rencanaTanam.varietasId))
    .innerJoin(s.komoditas, eq(s.komoditas.id, s.varietas.komoditasId))
    .where(and(eq(s.rencanaTanam.status, "disetujui"), eq(s.rencanaTanam.caraSemai, "semai"), inArray(s.rencanaBatch.status, ["rencana", "disemai"])))
    .orderBy(asc(s.rencanaBatch.tanggalSemai), asc(s.rencanaBatch.tanggalTanam));
  const hariIni = today();
  const akhirMinggu = addDays(mondayOf(hariIni), 7);
  const grup = [
    { t: "Terlambat", list: rows.filter((x) => x.b.status === "rencana" && x.b.tanggalSemai && x.b.tanggalSemai < hariIni) },
    { t: "Minggu ini", list: rows.filter((x) => x.b.status === "rencana" && x.b.tanggalSemai && x.b.tanggalSemai >= hariIni && x.b.tanggalSemai < akhirMinggu) },
    { t: "Akan datang", list: rows.filter((x) => x.b.status === "rencana" && (!x.b.tanggalSemai || x.b.tanggalSemai >= akhirMinggu)) },
    { t: "Sudah disemai, menunggu pindah tanam", list: rows.filter((x) => x.b.status === "disemai") },
  ];
  return (
    <>
      <PageHeader title="Daftar semai" sub="Rencana yang disetujui dengan cara semai otomatis masuk ke sini, termasuk batch Wheatgrass. Menandai disemai akan mengurangi stok benih dari batch paling lama (FEFO)." />
      {rows.length === 0 ? <Empty>Belum ada semai terjadwal. Setujui rencana tanam bercara semai untuk mengisi daftar ini.</Empty> : null}
      {grup.filter((g) => g.list.length).map((g) => (
        <section key={g.t} className="mb-6">
          <h2 className="h2 mb-2">{g.t} <span className="text-sm font-normal text-muted">({g.list.length})</span></h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {g.list.map(({ b, r, v, k }) => (
              <div key={b.id} className="card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <Link href={`/rencana/${r.id}`} className="font-medium hover:underline">{k.nama} · {v.nama}</Link>
                  <Pill tone={b.status === "disemai" ? "info" : g.t === "Terlambat" ? "bad" : "muted"}>batch {b.urutan}</Pill>
                </div>
                <div className="mt-1 text-sm text-muted">
                  Semai {b.tanggalSemai ? fmtDate(b.tanggalSemai) : <Belum />} · tanam {fmtDate(b.tanggalTanam)} · {b.jumlahBedeng} bedeng
                </div>
                <div className="text-sm">{b.benihButir != null ? `${num(b.benihButir, 0)} butir` : <Belum />}{b.benihGram != null ? ` · ${num(b.benihGram, 2)} g` : ""}</div>
                {b.status === "rencana" ? (
                  <ActionForm action={tandaiSemai} submit="Tandai disemai" small>
                    <input type="hidden" name="batchId" value={b.id} />
                    <input type="hidden" name="version" value={b.version} />
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Field label="Tanggal"><input type="date" name="tanggal" defaultValue={hariIni} className="input" /></Field>
                      <Field label="Benih dipakai (g)"><input name="gram" inputMode="decimal" defaultValue={b.benihGram ?? ""} className="input" /></Field>
                    </div>
                  </ActionForm>
                ) : <p className="mt-2 text-xs text-muted">Catat pindah tanam dari halaman rencana.</p>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
