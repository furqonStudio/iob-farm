/** Mode demo: berjalan di Vercel tanpa DATABASE_URL. Data di memori dan kembali ke awal saat server dimulai ulang. */
export function isDemo(): boolean {
  return Boolean(process.env.VERCEL) && !process.env.DATABASE_URL;
}
