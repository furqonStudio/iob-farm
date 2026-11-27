import type { NextConfig } from "next";

// Tanggal "hari ini" mengikuti waktu Bali (WITA), bukan zona waktu server.
process.env.TZ ??= "Asia/Makassar";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // File migrasi dibaca saat runtime, jadi harus ikut dibundel di Vercel.
  // Jangan tambahkan path node_modules di sini: dengan pnpm itu symlink dan ditolak Vercel.
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*"],
  },
  experimental: { serverActions: { bodySizeLimit: "15mb" } },
};

export default nextConfig;
