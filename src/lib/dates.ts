// Semua tanggal disimpan sebagai string "YYYY-MM-DD" (zona waktu WITA tidak berpengaruh).
export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function today(): string {
  return toISO(new Date());
}
export function addDays(s: string, n: number): string {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000);
}
/** Senin awal minggu dari tanggal s. */
export function mondayOf(s: string): string {
  const d = parseISO(s);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISO(d);
}
export function weekRange(startMonday: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(startMonday, i * 7));
}
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export function fmtDate(s: string | null | undefined): string {
  if (!s) return "—";
  const d = parseISO(s);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtShort(s: string): string {
  const d = parseISO(s);
  return `${d.getDate()} ${BULAN[d.getMonth()]}`;
}
/** Nomor minggu ISO, untuk label "M48". */
export function isoWeek(s: string): number {
  const d = parseISO(s);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
