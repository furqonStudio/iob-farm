import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, verifySession, type Role, type Session } from "./session";

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  return verifySession(c.get(COOKIE)?.value);
}
export async function requireSession(roles?: Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (roles && !roles.includes(s.role)) redirect(s.role === "mitra" ? "/mitra" : "/");
  return s;
}
export const requireStaff = () => requireSession(["admin", "staf"]);
export const requireAdmin = () => requireSession(["admin"]);
