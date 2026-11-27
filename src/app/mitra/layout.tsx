import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireSession } from "@/lib/auth";
import { requireConsent } from "@/lib/consent";
import { DemoBanner } from "@/components/DemoBanner";

export default async function MitraLayout({ children }: { children: React.ReactNode }) {
  const sess = await requireSession(["mitra"]);
  await requireConsent(sess);
  const db = await getDb();
  const [k] = sess.kebunId ? await db.select().from(s.kebun).where(eq(s.kebun.id, sess.kebunId)) : [];
  return (
    <div className="mx-auto max-w-3xl">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <div className="font-display font-semibold">{k?.nama ?? "Kebun mitra"}</div>
          <div className="truncate text-xs text-muted">{sess.nama}</div>
        </div>
        <form action="/logout" method="post"><button className="btn btn-sm">Keluar</button></form>
      </header>
      <DemoBanner />
      <main className="px-4 py-5">{children}</main>
    </div>
  );
}
