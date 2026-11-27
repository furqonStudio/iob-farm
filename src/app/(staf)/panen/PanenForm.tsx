"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { simpanPanen } from "../../actions/panen";
import { toISO } from "@/lib/dates";

export type BedengOpt = { id: number; kode: string; tanaman: { id: number; nama: string }[] };

export function PanenForm({ bedeng }: { bedeng: BedengOpt[] }) {
  const [state, action, pending] = useActionState(simpanPanen, null);
  const [bid, setBid] = useState<number | null>(bedeng.length === 1 ? bedeng[0].id : null);
  const ref = useRef<HTMLFormElement>(null);
  const cur = bedeng.find((b) => b.id === bid);
  const today = toISO(new Date());
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      {bedeng.length === 1 ? (
        <input type="hidden" name="bedengId" value={bedeng[0].id} />
      ) : (
        <label className="block">
          <span className="label">Bedeng</span>
          <select name="bedengId" className="input" required value={bid ?? ""} onChange={(e) => setBid(Number(e.target.value) || null)}>
            <option value="">Pilih bedeng…</option>
            {bedeng.map((b) => (
              <option key={b.id} value={b.id}>{b.kode} — {b.tanaman.map((t) => t.nama).join(", ") || "kosong"}</option>
            ))}
          </select>
        </label>
      )}
      <label className="block">
        <span className="label">Tanaman</span>
        <select name="tanamId" className="input" required>
          {(cur?.tanaman ?? []).map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="label">Tanggal</span>
          <input type="date" name="tanggal" defaultValue={today} className="input" required />
        </label>
        <label className="block">
          <span className="label">Berat (kg)</span>
          <input name="beratKg" inputMode="decimal" className="input" placeholder="kosong = belum tercatat" />
        </label>
      </div>
      <label className="block">
        <span className="label">Foto timbang</span>
        <input type="file" name="foto" accept="image/*" capture="environment" multiple className="input" />
        <span className="mt-1 block text-xs text-muted">Timbang tiap bedeng terpisah, satu foto per timbangan.</span>
      </label>
      <label className="block">
        <span className="label">Catatan</span>
        <input name="catatan" className="input" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={pending || !cur?.tanaman.length}>{pending ? "Menyimpan…" : "Simpan panen"}</button>
        {state?.error ? <p role="alert" className="text-sm text-bad">{state.error}</p> : null}
        {state?.ok ? <p role="status" className="text-sm text-ok">{state.ok}</p> : null}
      </div>
    </form>
  );
}
