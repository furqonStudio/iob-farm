import { and, desc, eq, type SQL } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";

function ringkas(a: unknown, b: unknown): string {
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return "";
  const out: string[] = [];
  for (const k of Object.keys(b as object)) {
    if (["updatedAt", "version", "passwordHash"].includes(k)) continue;
    const x = JSON.stringify((a as Record<string, unknown>)[k]);
    const y = JSON.stringify((b as Record<string, unknown>)[k]);
    if (x !== y) out.push(`${k}: ${x ?? "–"} → ${y}`);
  }
  return out.join(" · ");
}

export default async function Riwayat({ searchParams }: { searchParams: Promise<{ tabel?: string; id?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await getDb();
  const cond: SQL[] = [];
  if (sp.tabel) cond.push(eq(s.auditLog.tabel, sp.tabel));
  if (sp.id) cond.push(eq(s.auditLog.recordId, Number(sp.id)));
  const rows = await db
    .select({ a: s.auditLog, nama: s.users.nama })
    .from(s.auditLog)
    .leftJoin(s.users, eq(s.users.id, s.auditLog.userId))
    .where(cond.length ? and(...cond) : undefined)
    .orderBy(desc(s.auditLog.at))
    .limit(300);
  return (
    <>
      <PageHeader title="Riwayat perubahan" sub="Siapa mengubah apa dan kapan. 300 entri terakhir." />
      <form className="mb-3 flex flex-wrap gap-2" action="/riwayat">
        <input name="tabel" defaultValue={sp.tabel ?? ""} placeholder="Tabel (mis. panen)" className="input w-48" />
        <input name="id" defaultValue={sp.id ?? ""} placeholder="ID data" className="input w-28" />
        <button className="btn">Saring</button>
      </form>
      <div className="table-wrap">
        <table className="tbl text-xs">
          <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Data</th><th>Perubahan</th></tr></thead>
          <tbody>
            {rows.map(({ a, nama }) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap">{a.at.toLocaleString("id-ID", { timeZone: "Asia/Makassar" })}</td>
                <td>{nama ?? "sistem"}</td>
                <td>{a.aksi}</td>
                <td className="whitespace-nowrap">{a.tabel}{a.recordId ? ` #${a.recordId}` : ""}</td>
                <td className="max-w-[60ch] break-words">{a.aksi === "ubah" ? ringkas(a.sebelum, a.sesudah) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
