import { requireStaff } from "@/lib/auth";
import { EKSPOR } from "@/lib/ekspor";
import { PageHeader } from "@/components/ui";

export default async function EksporPage() {
  const s = await requireStaff();
  return (
    <>
      <PageHeader title="Ekspor data" sub="Unduh CSV yang bisa dibuka di Excel atau Google Sheets. Semua data milik IOB. Sel kosong berarti belum tercatat, bukan 0. Setiap ekspor dicatat di riwayat perubahan." />
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {Object.entries(EKSPOR)
          .filter(([, d]) => !d.admin || s.role === "admin")
          .map(([k, d]) => (
            <li key={k} className="card flex items-center justify-between gap-3 p-3">
              <span className="text-sm font-medium">{d.label}</span>
              <a href={`/api/ekspor/${k}`} className="btn btn-sm">Unduh CSV</a>
            </li>
          ))}
      </ul>
    </>
  );
}
