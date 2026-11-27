import type { NextConfig } from "next";

// Tanggal "hari ini" mengikuti waktu Bali (WITA), bukan zona waktu server.
process.env.TZ ??= "Asia/Makassar";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // File migrasi & berkas WASM PGlite dibaca saat runtime, jadi harus ikut dibundel di Vercel.
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*", "./node_modules/@electric-sql/pglite/dist/**/*"],
  },
  experimental: { serverActions: { bodySizeLimit: "15mb" } },
};

export default nextConfig;
