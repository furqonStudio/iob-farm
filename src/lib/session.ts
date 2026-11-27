import { SignJWT, jwtVerify } from "jose";

export type Role = "admin" | "staf" | "mitra";
export type Session = { uid: number; role: Role; nama: string; kebunId: number | null };

export const COOKIE = "iob_session";
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-only-secret-ganti-di-produksi-000000");

export async function signSession(s: Session): Promise<string> {
  return new SignJWT(s).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("12h").sign(key());
}
export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}
