import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifySession } from "./lib/session";

const PUBLIC = ["/login", "/privasi"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  const s = await verifySession(req.cookies.get(COOKIE)?.value);
  if (!s) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Belum login" }, { status: 401 });
    return NextResponse.redirect(new URL("/login", req.url));
  }
  // Mitra hanya boleh di portal mitra, foto, dan persetujuan PDP.
  if (s.role === "mitra" && !(pathname.startsWith("/mitra") || pathname.startsWith("/api/foto") || pathname.startsWith("/persetujuan") || pathname.startsWith("/logout"))) {
    return NextResponse.redirect(new URL("/mitra", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
