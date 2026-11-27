import { asc } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { listKebun } from "@/lib/queries";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageHeader, Pill } from "@/components/ui";
import { anonimkanPengguna, simpanPengguna } from "../../actions/master";

export default async function PenggunaPage() {
  await requireAdmin();
  const db = await getDb();
  const [users, kebun] = await Promise.all([db.select().from(s.users).orderBy(asc(s.users.role), asc(s.users.nama)), listKebun()]);
  const kName = new Map(kebun.map((k) => [k.id, k.nama]));
  const form = (u?: typeof s.users.$inferSelect) => (
    <ActionForm action={simpanPengguna} resetOnOk={!u} submit={u ? "Simpan" : "Tambah pengguna"}>
      {u ? (<><input type="hidden" name="id" value={u.id} /><input type="hidden" name="version" value={u.version} /></>) : null}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Nama"><input name="nama" defaultValue={u?.nama} className="input" required /></Field>
        <Field label="Nama pengguna"><input name="username" defaultValue={u?.username} className="input" required autoCapitalize="none" /></Field>
        <Field label="Peran">
          <select name="role" defaultValue={u?.role ?? "staf"} className="input"><option value="admin">Admin</option><option value="staf">Staf</option><option value="mitra">Mitra</option></select>
        </Field>
        <Field label="Kebun (untuk mitra)">
          <select name="kebunId" defaultValue={u?.kebunId ?? ""} className="input"><option value="">—</option>{kebun.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        </Field>
        <Field label="Telepon (opsional)"><input name="telepon" defaultValue={u?.telepon ?? ""} className="input" /></Field>
        <Field label={u ? "Kata sandi baru (opsional)" : "Kata sandi awal"}><input name="password" type="password" className="input" autoComplete="new-password" /></Field>
        {u ? (
          <Field label="Status"><select name="aktif" defaultValue={u.aktif ? "on" : "off"} className="input"><option value="on">Aktif</option><option value="off">Nonaktif</option></select></Field>
        ) : null}
      </div>
    </ActionForm>
  );
  return (
    <>
      <PageHeader title="Pengguna" sub="Satu akun per orang. Mitra hanya bisa melihat kebun dan bedeng miliknya. Menganonimkan akun memenuhi permintaan hapus data pribadi (UU PDP) tanpa menghapus catatan kebun." />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="table-wrap self-start">
          <table className="tbl">
            <thead><tr><th>Nama</th><th>Pengguna</th><th>Peran</th><th>Kebun</th><th>Persetujuan PDP</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="font-medium">{u.nama}{!u.aktif ? <> <Pill>nonaktif</Pill></> : null}</td>
                  <td>{u.username}</td>
                  <td className="capitalize">{u.role}</td>
                  <td>{u.kebunId ? kName.get(u.kebunId) : "—"}</td>
                  <td>{u.persetujuanPdpAt ? <Pill tone="ok">sudah</Pill> : <Pill tone="warn">belum</Pill>}</td>
                  <td>
                    <details>
                      <summary className="btn btn-sm cursor-pointer list-none">Ubah</summary>
                      <div className="mt-2 w-[min(85vw,420px)] space-y-4">
                        {form(u)}
                        <ActionForm action={anonimkanPengguna} submit="Anonimkan" danger small>
                          <input type="hidden" name="id" value={u.id} />
                          <Field label='Ketik "ANONIMKAN" untuk konfirmasi'><input name="konfirmasi" className="input" /></Field>
                        </ActionForm>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card self-start p-4">
          <h2 className="h2 mb-3">Tambah pengguna</h2>
          {form()}
        </div>
      </div>
    </>
  );
}
