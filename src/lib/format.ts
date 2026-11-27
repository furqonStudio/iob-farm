export const BELUM = "belum tercatat";

export function num(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return BELUM;
  return v.toLocaleString("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
export function kgStr(v: number | null | undefined, digits = 1): string {
  const n = num(v, digits);
  return n === BELUM ? n : `${n} kg`;
}
export function pct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return BELUM;
  return `${Math.round(v * 100)}%`;
}
/** Ubah input form: kosong -> null (belum tercatat), bukan 0. */
export function optNum(v: FormDataEntryValue | null): number | null {
  if (v === null) return null;
  const s = String(v).trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export function reqNum(v: FormDataEntryValue | null, label: string): number {
  const n = optNum(v);
  if (n === null) throw new UserError(`${label} wajib diisi dengan angka.`);
  return n;
}
export function optStr(v: FormDataEntryValue | null): string | null {
  if (v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}
export function reqStr(v: FormDataEntryValue | null, label: string): string {
  const s = optStr(v);
  if (s === null) throw new UserError(`${label} wajib diisi.`);
  return s;
}
export function reqInt(v: FormDataEntryValue | null, label: string): number {
  return Math.round(reqNum(v, label));
}
export class UserError extends Error {}
