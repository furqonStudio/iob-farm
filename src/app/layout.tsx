import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--font-body" });
const head = Space_Grotesk({ subsets: ["latin"], variable: "--font-head" });

export const metadata: Metadata = {
  title: "IOB Kebun",
  description: "Rencana tanam, bedeng, benih, panen, dan sortir Island Organics Bali",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2f6b3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className={`${body.variable} ${head.variable} antialiased`}>{children}</body>
    </html>
  );
}
