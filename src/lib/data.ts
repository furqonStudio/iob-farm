import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { PgTable, PgColumn } from "drizzle-orm/pg-core";
import { getDb, schema, type DB } from "@/db";
import { UserError } from "./format";
import type { Session } from "./session";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export type Conn = DB | Tx;

type Versioned = PgTable & { id: PgColumn; version: PgColumn };

export async function logAudit(
  conn: Conn,
  s: Session | null,
  aksi: string,
  tabel: string,
  recordId: number | null,
  sebelum: unknown,
  sesudah: unknown,
) {
  await conn.insert(schema.auditLog).values({
    userId: s?.uid ?? null,
    aksi,
    tabel,
    recordId,
    sebelum: sebelum ?? null,
    sesudah: sesudah ?? null,
  });
}

/** Insert + catat audit. */
export async function insertAudited<T extends PgTable>(
  conn: Conn,
  s: Session,
  table: T,
  tabel: string,
  values: T["$inferInsert"],
): Promise<T["$inferSelect"]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [row] = (await conn.insert(table).values(values as any).returning()) as any[];
  await logAudit(conn, s, "tambah", tabel, row.id ?? null, null, row);
  return row;
}

/**
 * Update dengan penguncian versi: gagal jika data sudah diubah orang lain sejak dibuka,
 * sehingga input bersamaan tidak saling menimpa.
 */
export async function updateVersioned<T extends Versioned>(
  conn: Conn,
  s: Session,
  table: T,
  tabel: string,
  id: number,
  expectedVersion: number | null,
  values: Partial<T["$inferInsert"]>,
): Promise<T["$inferSelect"]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = table as any;
  const [before] = await conn.select().from(t).where(eq(t.id, id));
  if (!before) throw new UserError("Data tidak ditemukan.");
  const cond = expectedVersion === null ? eq(t.id, id) : and(eq(t.id, id), eq(t.version, expectedVersion));
  const rows = await conn
    .update(t)
    .set({ ...values, version: sql`${t.version} + 1`, updatedAt: new Date() })
    .where(cond)
    .returning();
  if (rows.length === 0) {
    throw new UserError("Data ini sudah diubah orang lain sejak Anda membukanya. Muat ulang halaman lalu coba lagi.");
  }
  await logAudit(conn, s, "ubah", tabel, id, before, rows[0]);
  return rows[0] as T["$inferSelect"];
}

export { getDb, schema };

/** Bungkus server action: tangkap UserError menjadi pesan untuk form. */
export type ActionState = { ok?: string; error?: string } | null;
export async function runAction(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    const msg = await fn();
    return { ok: msg || "Tersimpan." };
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    if (/unique|duplicate/i.test(msg)) return { error: "Data dengan kode/kunci yang sama sudah ada." };
    return { error: "Gagal menyimpan. Coba lagi; jika berulang, hubungi admin." };
  }
}
