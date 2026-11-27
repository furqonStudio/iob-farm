"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { kirimLaporan } from "../actions/mitra";
import { toISO } from "@/lib/dates";

type Opt = { id: number; kode: string; tanaman: { id: number; nama: string }[] };
const JENIS = [
  { k: "panen", l: "Panen" },
  { k: "cek_hidup", l: "Cek hidup" },
  { k: "bongkar", l: "Bongkar" },
  { k: "kendala", l: "Kendala" },
  { k: "permintaan_benih", l: "Minta benih" },
];

export function LaporanForm({ bedeng, varietas, awal }: { bedeng: Opt[]; varietas: { id: number; nama: string }[]; awal?: { jenis?: string; bedengId?: number } }) {
  const [state, action, pending] = useActionState(kirimLaporan, null);
  const [jenis, setJenis] = useState(awal?.jenis ?? "panen");
  const [bid, setBid] = useState<number | null>(awal?.bedengId ?? null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const cur = bedeng.find((b) => b.id === bid);
  const pakaiBedeng = ["panen", "cek_hidup", "bongkar", "kendala"].includes(jenis);
  const pakaiTanaman = ["panen", "cek_hidup"].includes(jenis);
  const today = toISO(new Date());
  return (
    <form ref={ref} action={action} className="space-y-3">
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Jenis laporan">
        {JENIS.map((j) => (
          <label key={j.k} className={`btn btn-sm cursor-pointer ${jenis === j.k ? "border-accent bg-accent-soft text-accent" : ""}`}>
            <input type="radio" name="jenis" value={j.k} checked={jenis === j.k} onChange={() => setJenis(j.k)} className="sr-only" />
            {j.l}
          </label>
        ))}
      </div>
      <label className="block"><span className="label">Tanggal</span><input type="date" name="tanggal" defaultValue={today} className="input" /></label>
      {pakaiBedeng ? (
        <label className="block">
          <span className="label">Bedeng{jenis === "kendala" ? " (opsional)" : ""}</span>
          <select name="bedengId" className="input" value={bid ?? ""} onChange={(e) => setBid(Number(e.target.value) || null)}>
            <option value="">Pilih bedeng…</option>
            {bedeng.map((b) => <option key={b.id} value={b.id}>{b.kode} — {b.tanaman.map((t) => t.nama).join(", ") || "kosong"}</option>)}
          </select>
        </label>
      ) : null}
      {pakaiTanaman ? (
        <label className="block">
          <span className="label">Tanaman</span>
          <select name="tanamId" className="input">{(cur?.tanaman ?? []).map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select>
        </label>
      ) : null}
      {jenis === "panen" ? (
        <label className="block"><span className="label">Berat (kg)</span><input name="beratKg" inputMode="decimal" className="input" /></label>
      ) : null}
      {jenis === "cek_hidup" ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className="label">% hidup</span><input name="persenHidup" inputMode="numeric" className="input" /></label>
          <label className="block"><span className="label">Tindakan</span>
            <select name="tindakan" className="input"><option value="lanjut">Lanjut</option><option value="sulam">Sulam</option><option value="bongkar">Bongkar</option></select>
          </label>
        </div>
      ) : null}
      {jenis === "permintaan_benih" ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 block"><span className="label">Varietas</span>
            <select name="varietasId" className="input">{varietas.map((v) => <option key={v.id} value={v.id}>{v.nama}</option>)}</select>
          </label>
          <label className="block"><span className="label">Jumlah</span><input name="jumlah" inputMode="decimal" className="input" /></label>
          <label className="block"><span className="label">Satuan</span>
            <select name="satuan" className="input"><option>gram</option><option>butir</option><option>paket</option></select>
          </label>
        </div>
      ) : null}
      {jenis === "panen" || jenis === "kendala" ? (
        <label className="block">
          <span className="label">{jenis === "panen" ? "Foto timbang (wajib)" : "Foto (opsional)"}</span>
          <input type="file" name="foto" accept="image/*" capture="environment" multiple className="input" />
        </label>
      ) : null}
      <label className="block"><span className="label">{jenis === "kendala" ? "Kendala" : "Catatan"}</span><textarea name="catatan" rows={2} className="input" /></label>
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Mengirim…" : "Kirim laporan"}</button>
      {state?.error ? <p role="alert" className="text-sm text-bad">{state.error}</p> : null}
      {state?.ok ? <p role="status" className="text-sm text-ok">{state.ok}</p> : null}
    </form>
  );
}
