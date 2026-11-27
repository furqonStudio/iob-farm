import { Nav } from "@/components/Nav";
import { DemoBanner } from "@/components/DemoBanner";
import { requireStaff } from "@/lib/auth";
import { requireConsent } from "@/lib/consent";
import { jumlahLaporanMenunggu } from "@/lib/queries";

export default async function StafLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStaff();
  await requireConsent(s);
  const menunggu = await jumlahLaporanMenunggu();
  const items = [
    { href: "/", label: "Ringkasan" },
    { href: "/permintaan", label: "Permintaan & kekurangan" },
    { href: "/rencana", label: "Rencana tanam" },
    { href: "/semai", label: "Daftar semai" },
    { href: "/bedeng", label: "Bedeng" },
    { href: "/panen", label: "Panen & foto timbang" },
    { href: "/penerimaan", label: "Penerimaan & sortir" },
    { href: "/benih", label: "Stok benih" },
    { href: "/laporan", label: "Laporan mitra", badge: menunggu },
    { href: "/master", label: "Data master" },
    { href: "/ekspor", label: "Ekspor data" },
    ...(s.role === "admin" ? [{ href: "/pengguna", label: "Pengguna" }, { href: "/riwayat", label: "Riwayat perubahan" }] : []),
  ];
  return (
    <div className="lg:flex">
      <Nav items={items} user={{ nama: s.nama, role: s.role }} />
      <div className="min-w-0 flex-1">
        <DemoBanner />
        <main className="px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
