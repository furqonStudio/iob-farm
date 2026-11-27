import { SignJWT, jwtVerify } from "jose";

export type Role = "admin" | "staf" | "mitra";
export type Session = { uid: number; role: Role; nama: string; kebunId: number | null };

export const COOKIE = "iob_session";
const DEV_SECRET = "dev-only-secret-ganti-di-produksi-000000";
/**
 * Dengan database sungguhan (DATABASE_URL), SESSION_SECRET wajib di produksi.
 * Mode demo boleh memakai kunci bawaan: datanya contoh dan kata sandinya sudah tertulis di README.
 */
export function sessionSecretMissing(): boolean {
  const s = process.env.SESSION_SECRET;
  return process.env.NODE_ENV === "production" && Boolean(process.env.DATABASE_URL) && (!s || s.length < 32);
}
const key = () => {
  if (sessionSecretMissing()) return null;
  return new TextEncoder().encode(process.env.SESSION_SECRET || DEV_SECRET);
};

export async function signSession(s: Session): Promise<string> {
  const k = key();
  if (!k) throw new Error("SESSION_SECRET belum diisi (minimal 32 karakter).");
  return new SignJWT(s).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("12h").sign(k);
}
export async function verifySession(token: string | undefined): Promise<Session | null> {
  const k = key();
  if (!token || !k) return null;
  try {
    const { payload } = await jwtVerify(token, k);
    return payload as unknown as Session;
  } catch {
    return null;
  }
}
