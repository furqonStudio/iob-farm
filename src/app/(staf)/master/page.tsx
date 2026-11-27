import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import clsx from "clsx";
import { getDb, schema as s } from "@/db";
import { listKebun, listVarietas } from "@/lib/queries";
import { ActionForm } from "@/components/ActionForm";
import { Kg, PageHeader, Field, Pill, Belum } from "@/components/ui";
import { simpanKebun, simpanKomoditas, simpanVarietas, tambahBedeng } from "../../actions/master";

const TABS = [
  { k: "varietas", l: "Varietas & acuan tanam" },
  { k: "komoditas", l: "Komoditas & grade" },
  { k: "kebun", l: "Kebun inti & mitra" },
  { k: "bedeng", l: "Kode bedeng" },
];

export default async function MasterPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab ?? "varietas";
  return (
    <>
      <PageHeader title="Data master" sub="Komoditas, varietas, kebun, dan bedeng baru bisa ditambah kapan saja tanpa mengubah alur kerja." />
      <nav className="mb-5 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((t) => (
          <Link
            key={t.k}
            href={`/master?tab=${t.k}`}
            className={clsx("-mb-px border-b-2 px-3 py-2 text-sm", tab === t.k ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:text-fg")}
          >
            {t.l}
          </Link>
        ))}
      </nav>
      {tab === "varietas" && <VarietasTab />}
      {tab === "komoditas" && <KomoditasTab />}
      {tab === "kebun" && <KebunTab />}
      {tab === "bedeng" && <BedengTab />}
    </>
  );
}

async function VarietasTab() {
  const db = await getDb();
  const [vars, kom] = await Promise.all([listVarietas(), db.select().from(s.komoditas).orderBy(asc(s.komoditas.nama))]);
  return (
    <>
      <p className="mb-3 text-sm text-muted">
        Acuan dipakai untuk menghitung rencana tanam. Hasil per bedeng di sini adalah asumsi awal; setelah ada cukup data timbang, rencana memakai hasil aktual.
      </p>
      <div className="table-wrap mb-6">
        <table className="tbl">
          <thead>
            <tr>
              <th>Varietas</th>
              <th>Cara</th>
              <th>Jarak tanam</th>
              <th>Semai (hari)</th>
              <th>Umur panen (hari)</th>
              <th>Lama panen (mgg)</th>
              <th>Populasi/bedeng</th>
              <th>Hasil kg/bedeng/mgg</th>
              <th>Butir/gram</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {vars.map(({ v, komoditas }) => (
              <tr key={v.id}>
                <td className="font-medium">
                  {komoditas} · {v.nama}
                </td>
                <td>{v.caraSemai === "semai" ? "Semai dulu" : "Tebar langsung"}</td>
                <td>{v.jarakTanam ?? <Belum />}</td>
                <td>{v.caraSemai === "tebar" ? "—" : <Kg v={v.hariSemai} unit="" />}</td>
                <td><Kg v={v.umurPanenHari} unit="" /></td>
                <td><Kg v={v.lamaPanenMinggu} unit="" /></td>
                <td><Kg v={v.populasiPerBedeng} unit="" digits={0} /></td>
                <td><Kg v={v.hasilKgPerBedengMinggu} digits={2} /></td>
                <td><Kg v={v.butirPerGram} unit="" /></td>
                <td>
                  <details>
                    <summary className="btn btn-sm cursor-pointer list-none">Ubah</summary>
                    <div className="mt-2 w-[min(90vw,640px)]">
                      <VarietasForm kom={kom} v={v} />
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card max-w-3xl p-4">
        <h2 className="h2 mb-3">Tambah varietas</h2>
        <VarietasForm kom={kom} />
      </div>
    </>
  );
}

function VarietasForm({ kom, v }: { kom: { id: number; nama: string }[]; v?: typeof s.varietas.$inferSelect }) {
  return (
    <ActionForm action={simpanVarietas} resetOnOk={!v} submit={v ? "Simpan acuan" : "Tambah varietas"}>
      {v ? (
        <>
          <input type="hidden" name="id" value={v.id} />
          <input type="hidden" name="version" value={v.version} />
        </>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Komoditas">
          <select name="komoditasId" className="input" defaultValue={v?.komoditasId} required>
            {kom.map((k) => (
              <option key={k.id} value={k.id}>{k.nama}</option>
            ))}
          </select>
        </Field>
        <Field label="Nama varietas"><input name="nama" className="input" defaultValue={v?.nama} required /></Field>
        <Field label="Cara">
          <select name="caraSemai" className="input" defaultValue={v?.caraSemai ?? "semai"}>
            <option value="semai">Semai dulu</option>
            <option value="tebar">Tebar langsung</option>
          </select>
        </Field>
        <Field label="Jarak tanam"><input name="jarakTanam" className="input" defaultValue={v?.jarakTanam ?? ""} placeholder="mis. 40 × 50 cm" /></Field>
        <Field label="Lama semai (hari)"><input name="hariSemai" inputMode="numeric" className="input" defaultValue={v?.hariSemai ?? ""} /></Field>
        <Field label="Umur panen (hari)" hint="Dihitung dari tanggal tanam/tebar"><input name="umurPanenHari" inputMode="numeric" className="input" defaultValue={v?.umurPanenHari ?? ""} /></Field>
        <Field label="Lama panen (minggu)"><input name="lamaPanenMinggu" inputMode="numeric" className="input" defaultValue={v?.lamaPanenMinggu ?? ""} /></Field>
        <Field label="Populasi per bedeng"><input name="populasiPerBedeng" inputMode="numeric" className="input" defaultValue={v?.populasiPerBedeng ?? ""} /></Field>
        <Field label="Hasil kg/bedeng/minggu"><input name="hasilKgPerBedengMinggu" inputMode="decimal" className="input" defaultValue={v?.hasilKgPerBedengMinggu ?? ""} /></Field>
        <Field label="Butir per gram"><input name="butirPerGram" inputMode="decimal" className="input" defaultValue={v?.butirPerGram ?? ""} /></Field>
        <Field label="Cadangan benih (%)"><input name="cadanganBenihPersen" inputMode="numeric" className="input" defaultValue={v?.cadanganBenihPersen ?? 15} /></Field>
        <Field label="Catatan"><input name="catatan" className="input" defaultValue={v?.catatan ?? ""} /></Field>
      </div>
    </ActionForm>
  );
}

async function KomoditasTab() {
  const db = await getDb();
  const kom = await db.select().from(s.komoditas).orderBy(asc(s.komoditas.nama));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="table-wrap self-start">
        <table className="tbl">
          <thead><tr><th>Komoditas</th><th>Penilaian sortir</th><th></th></tr></thead>
          <tbody>
            {kom.map((k) => (
              <tr key={k.id}>
                <td className="font-medium">{k.nama}</td>
                <td>{k.pakaiGrade ? <span className="flex flex-wrap gap-1">{k.grades.map((g) => <Pill key={g} tone="info">Grade {g}</Pill>)}</span> : <span className="text-muted">Layak jual / reject</span>}</td>
                <td>
                  <details>
                    <summary className="btn btn-sm cursor-pointer list-none">Ubah</summary>
                    <div className="mt-2 w-72">
                      <ActionForm action={simpanKomoditas} resetOnOk={false}>
                        <input type="hidden" name="id" value={k.id} />
                        <input type="hidden" name="version" value={k.version} />
                        <Field label="Nama"><input name="nama" className="input" defaultValue={k.nama} /></Field>
                        <Field label="Grade (pisahkan koma)" className="mt-2"><input name="grades" className="input" defaultValue={k.grades.join(", ")} /></Field>
                      </ActionForm>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card self-start p-4">
        <h2 className="h2 mb-3">Tambah komoditas</h2>
        <ActionForm action={simpanKomoditas} submit="Tambah">
          <Field label="Nama"><input name="nama" className="input" required /></Field>
          <Field label="Grade (opsional)" hint="Kosongkan jika cukup layak jual/reject. Contoh: 1, 2, 3" className="mt-3">
            <input name="grades" className="input" />
          </Field>
        </ActionForm>
      </div>
    </div>
  );
}

async function KebunTab() {
  const kebun = await listKebun();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="table-wrap self-start">
        <table className="tbl">
          <thead><tr><th>Kode</th><th>Nama</th><th>Jenis</th><th>Lokasi</th><th>Status</th></tr></thead>
          <tbody>
            {kebun.map((k) => (
              <tr key={k.id}>
                <td className="font-medium">{k.kode}</td>
                <td>{k.nama}</td>
                <td>{k.jenis === "inti" ? "Kebun inti" : "Mitra plasma"}</td>
                <td>{k.lokasi ?? <Belum />}</td>
                <td>{k.aktif ? <Pill tone="ok">Aktif</Pill> : <Pill>Nonaktif</Pill>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card self-start p-4">
        <h2 className="h2 mb-3">Tambah kebun</h2>
        <ActionForm action={simpanKebun} submit="Tambah">
          <div className="space-y-3">
            <Field label="Kode"><input name="kode" className="input" placeholder="mis. MTR-05" required /></Field>
            <Field label="Nama"><input name="nama" className="input" required /></Field>
            <Field label="Jenis">
              <select name="jenis" className="input"><option value="mitra">Mitra plasma</option><option value="inti">Kebun inti</option></select>
            </Field>
            <Field label="Lokasi"><input name="lokasi" className="input" /></Field>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}

async function BedengTab() {
  const db = await getDb();
  const kebun = await listKebun();
  const jumlah = await db
    .select({ kebunId: s.bedeng.kebunId, n: sql<number>`count(*)`.mapWith(Number) })
    .from(s.bedeng)
    .where(eq(s.bedeng.aktif, true))
    .groupBy(s.bedeng.kebunId);
  const n = new Map(jumlah.map((j) => [j.kebunId, j.n]));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="table-wrap self-start">
        <table className="tbl">
          <thead><tr><th>Kebun</th><th>Jumlah bedeng aktif</th><th></th></tr></thead>
          <tbody>
            {kebun.map((k) => (
              <tr key={k.id}>
                <td className="font-medium">{k.nama}</td>
                <td>{n.get(k.id) ?? 0}</td>
                <td><Link className="text-accent underline" href={`/bedeng?kebun=${k.id}`}>Lihat bedeng</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card self-start p-4">
        <h2 className="h2 mb-1">Tambah kode bedeng</h2>
        <p className="mb-3 text-xs text-muted">Buat banyak kode sekaligus. Contoh awalan “INT-A” nomor 1–40 → INT-A01 … INT-A40.</p>
        <ActionForm action={tambahBedeng} submit="Buat kode">
          <div className="space-y-3">
            <Field label="Kebun">
              <select name="kebunId" className="input" required>
                {kebun.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </Field>
            <Field label="Awalan kode"><input name="awalan" className="input" required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Dari nomor"><input name="dari" inputMode="numeric" className="input" defaultValue={1} /></Field>
              <Field label="Sampai nomor"><input name="sampai" inputMode="numeric" className="input" required /></Field>
            </div>
            <Field label="Luas per bedeng (m², opsional)"><input name="luasM2" inputMode="decimal" className="input" /></Field>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
