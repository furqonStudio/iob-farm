import { isDemo } from "@/lib/mode";

export function DemoBanner() {
  if (!isDemo()) return null;
  return (
    <div role="note" className="border-b border-line bg-surface-2 px-4 py-2 text-xs text-warn">
      Mode demo: data contoh, bukan data IOB. Perubahan bisa hilang sewaktu-waktu saat server dimulai ulang.
    </div>
  );
}
