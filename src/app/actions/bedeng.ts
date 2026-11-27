"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireStaff } from "@/lib/auth";
import { runAction, type ActionState } from "@/lib/data";
import { optNum, optStr, reqInt, reqStr } from "@/lib/format";
import { bongkarBedeng, catatCekHidup, tanamKeBedeng, tutupSiklus } from "@/lib/ops";

const done = (id: number) => {
  revalidatePath(`/bedeng/${id}`);
  revalidatePath("/bedeng");
  revalidatePath("/");
};

export async function aksiTanam(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const bedengId = reqInt(fd.get("bedengId"), "Bedeng");
    await db.transaction(async (tx) =>
      tanamKeBedeng(tx, sess, {
        bedengId,
        varietasId: reqInt(fd.get("varietasId"), "Varietas"),
        peran: (String(fd.get("peran") ?? "utama") as "utama" | "sulam" | "selip"),
        tanggalTanam: reqStr(fd.get("tanggal"), "Tanggal tanam"),
        jumlahTanaman: optNum(fd.get("jumlahTanaman")),
        porsiBedeng: optNum(fd.get("porsi")) ?? 1,
      }),
    );
    done(bedengId);
    return "Tanam dicatat.";
  });
}

export async function aksiCekHidup(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const bedengId = reqInt(fd.get("bedengId"), "Bedeng");
    await catatCekHidup(db, sess, {
      tanamId: reqInt(fd.get("tanamId"), "Tanaman"),
      tanggal: reqStr(fd.get("tanggal"), "Tanggal"),
      persenHidup: optNum(fd.get("persenHidup")),
      tindakan: String(fd.get("tindakan")) as "lanjut" | "sulam" | "bongkar",
      catatan: optStr(fd.get("catatan")),
    });
    done(bedengId);
    return "Cek hidup dicatat.";
  });
}

export async function aksiTutupSiklus(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const bedengId = reqInt(fd.get("bedengId"), "Bedeng");
    await tutupSiklus(db, sess, {
      tanamId: reqInt(fd.get("tanamId"), "Tanaman"),
      tanggal: reqStr(fd.get("tanggal"), "Tanggal"),
      alasan: String(fd.get("alasan")) as "bongkar" | "panen_habis" | "rusak",
      version: optNum(fd.get("version")),
    });
    done(bedengId);
    return "Siklus ditutup.";
  });
}

export async function aksiBongkar(_: ActionState, fd: FormData) {
  return runAction(async () => {
    const sess = await requireStaff();
    const db = await getDb();
    const bedengId = reqInt(fd.get("bedengId"), "Bedeng");
    const n = await db.transaction((tx) => bongkarBedeng(tx, sess, bedengId, reqStr(fd.get("tanggal"), "Tanggal")));
    done(bedengId);
    return `Bongkar dicatat (${n} tanaman ditutup). Bedeng siap dipakai rencana baru.`;
  });
}
