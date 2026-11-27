import type { NextConfig } from "next";

// Tanggal "hari ini" mengikuti waktu Bali (WITA), bukan zona waktu server.
process.env.TZ ??= "Asia/Makassar";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  experimental: { serverActions: { bodySizeLimit: "15mb" } },
};

export default nextConfig;
