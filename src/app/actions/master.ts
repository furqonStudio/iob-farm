"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as s } from "@/db";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { insertAudited, runAction, updateVersioned, logAudit, type ActionState } from "@/lib/data";
import { optNum, optStr, reqInt, reqStr, UserError } from "@/lib/format";

const ver = (fd: FormData) => {
  const v = optNum(fd.get("version"));
  return v === null ? null : Math.round(v);
};

export async function simpanKebun(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const id = optNum(fd.get("id"));
    const values = {
      kode: reqStr(fd.get("kode"), "Kode").toUpperCase(),
      nama: reqStr(fd.get("nama"), "Nama"),
      jenis: (fd.get("jenis") === "inti" ? "inti" : "mitra") as "inti" | "mitra",
      lokasi: optStr(fd.get("lokasi")),
      aktif: fd.get("aktif") !== "off",
    };
    if (id) await updateVersioned(db, sess, s.kebun, "kebun", id, ver(fd), values);
    else await insertAudited(db, sess, s.kebun, "kebun", values);
    revalidatePath("/master");
    return id ? "Kebun diperbarui." : "Kebun ditambahkan.";
  });
}

export async function simpanKomoditas(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const id = optNum(fd.get("id"));
    const grades = String(fd.get("grades") ?? "")
      .split(",")
      .map((g) => g.trim())
      .filter(Boolean);
    const values = { nama: reqStr(fd.get("nama"), "Nama komoditas"), pakaiGrade: grades.length > 0, grades };
    if (id) await updateVersioned(db, sess, s.komoditas, "komoditas", id, ver(fd), values);
    else await insertAudited(db, sess, s.komoditas, "komoditas", values);
    revalidatePath("/master");
    return id ? "Komoditas diperbarui." : "Komoditas ditambahkan.";
  });
}

export async function simpanVarietas(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const id = optNum(fd.get("id"));
    const int = (k: string) => {
      const n = optNum(fd.get(k));
      return n === null ? null : Math.round(n);
    };
    const values = {
      komoditasId: reqInt(fd.get("komoditasId"), "Komoditas"),
      nama: reqStr(fd.get("nama"), "Nama varietas"),
      jarakTanam: optStr(fd.get("jarakTanam")),
      caraSemai: (fd.get("caraSemai") === "tebar" ? "tebar" : "semai") as "semai" | "tebar",
      hariSemai: int("hariSemai"),
      umurPanenHari: int("umurPanenHari"),
      lamaPanenMinggu: int("lamaPanenMinggu"),
      populasiPerBedeng: int("populasiPerBedeng"),
      hasilKgPerBedengMinggu: optNum(fd.get("hasilKgPerBedengMinggu")),
      butirPerGram: optNum(fd.get("butirPerGram")),
      cadanganBenihPersen: int("cadanganBenihPersen") ?? 15,
      catatan: optStr(fd.get("catatan")),
    };
    if (id) await updateVersioned(db, sess, s.varietas, "varietas", id, ver(fd), values);
    else await insertAudited(db, sess, s.varietas, "varietas", values);
    revalidatePath("/master");
    return id ? "Acuan varietas diperbarui." : "Varietas ditambahkan.";
  });
}

/** Tambah banyak bedeng sekaligus: awalan + nomor urut, mis. "M1-B" 1..40 → M1-B01..M1-B40. */
export async function tambahBedeng(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const kebunId = reqInt(fd.get("kebunId"), "Kebun");
    const awalan = reqStr(fd.get("awalan"), "Awalan kode");
    const dari = reqInt(fd.get("dari"), "Nomor awal");
    const sampai = reqInt(fd.get("sampai"), "Nomor akhir");
    if (sampai < dari || sampai - dari > 500) throw new UserError("Rentang nomor tidak valid (maksimal 500 sekaligus).");
    const luas = optNum(fd.get("luasM2"));
    const pad = String(sampai).length < 2 ? 2 : String(sampai).length;
    const rows: { kode: string; kebunId: number; luasM2: number | null }[] = [];
    for (let n = dari; n <= sampai; n++) rows.push({ kode: `${awalan}${String(n).padStart(pad, "0")}`, kebunId, luasM2: luas });
    await db.transaction(async (tx) => {
      const ins = await tx.insert(s.bedeng).values(rows).onConflictDoNothing().returning({ id: s.bedeng.id, kode: s.bedeng.kode });
      await logAudit(tx, sess, "tambah_massal", "bedeng", null, null, ins);
    });
    revalidatePath("/master");
    revalidatePath("/bedeng");
    return `${rows.length} kode bedeng diproses (kode yang sudah ada dilewati).`;
  });
}

export async function nonaktifBedeng(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const id = reqInt(fd.get("id"), "Bedeng");
    await updateVersioned(db, sess, s.bedeng, "bedeng", id, ver(fd), { aktif: fd.get("aktif") === "on" });
    revalidatePath("/master");
  });
}

// ---------------- Pengguna (admin) ----------------
export async function simpanPengguna(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireAdmin();
    const db = await getDb();
    const id = optNum(fd.get("id"));
    const role = String(fd.get("role")) as "admin" | "staf" | "mitra";
    if (!["admin", "staf", "mitra"].includes(role)) throw new UserError("Peran tidak valid.");
    const kebunId = optNum(fd.get("kebunId"));
    if (role === "mitra" && !kebunId) throw new UserError("Akun mitra wajib dikaitkan ke satu kebun.");
    const pw = optStr(fd.get("password"));
    const values = {
      nama: reqStr(fd.get("nama"), "Nama"),
      username: reqStr(fd.get("username"), "Nama pengguna").toLowerCase(),
      role,
      kebunId: role === "mitra" ? kebunId : null,
      telepon: optStr(fd.get("telepon")),
      aktif: fd.get("aktif") !== "off",
    };
    if (pw && pw.length < 8) throw new UserError("Kata sandi minimal 8 karakter.");
    if (id) {
      await updateVersioned(db, sess, s.users, "users", id, ver(fd), {
        ...values,
        ...(pw ? { passwordHash: await bcrypt.hash(pw, 10) } : {}),
      });
    } else {
      if (!pw) throw new UserError("Kata sandi awal wajib diisi.");
      await insertAudited(db, sess, s.users, "users", { ...values, passwordHash: await bcrypt.hash(pw, 10) });
    }
    revalidatePath("/pengguna");
    return id ? "Pengguna diperbarui." : "Pengguna ditambahkan.";
  });
}

/** Hak hapus UU PDP: identitas dianonimkan, catatan operasional tetap. */
export async function anonimkanPengguna(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireAdmin();
    const db = await getDb();
    const id = reqInt(fd.get("id"), "Pengguna");
    if (id === sess.uid) throw new UserError("Tidak bisa menganonimkan akun sendiri.");
    if (fd.get("konfirmasi") !== "ANONIMKAN") throw new UserError('Ketik ANONIMKAN untuk konfirmasi.');
    await db.transaction(async (tx) => {
      const [before] = await tx.select().from(s.users).where(eq(s.users.id, id));
      await tx
        .update(s.users)
        .set({
          nama: `Pengguna dihapus #${id}`,
          username: `dihapus-${id}-${Date.now()}`,
          telepon: null,
          aktif: false,
          passwordHash: "-",
          updatedAt: new Date(),
        })
        .where(eq(s.users.id, id));
      await logAudit(tx, sess, "anonimkan_pdp", "users", id, { nama: before?.nama ? "[disembunyikan]" : null }, null);
    });
    revalidatePath("/pengguna");
    return "Identitas pengguna dianonimkan.";
  });
}
