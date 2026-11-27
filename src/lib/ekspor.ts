// Definisi ekspor CSV. Semua data milik IOB dan bisa diekspor penuh.
export const EKSPOR: Record<string, { label: string; sql: string; admin?: boolean }> = {
  panen: {
    label: "Panen + penerimaan & sortir",
    sql: `select p.id, p.tanggal, k.nama as kebun, k.jenis as jenis_kebun, b.kode as bedeng, km.nama as komoditas, v.nama as varietas,
      p.berat_kg as berat_panen_kg, r.tanggal as tanggal_terima, r.berat_diterima_kg, (p.berat_kg - r.berat_diterima_kg) as selisih_kg,
      r.layak_jual_kg, r.grade_kg::text as grade_kg, r.reject_kg, r.alasan_reject, p.laporan_id as dari_laporan_mitra,
      (select count(*) from foto f where f.panen_id = p.id) as jumlah_foto
      from panen p join bedeng b on b.id = p.bedeng_id join kebun k on k.id = b.kebun_id
      join varietas v on v.id = p.varietas_id join komoditas km on km.id = v.komoditas_id
      left join penerimaan r on r.panen_id = p.id order by p.tanggal desc, p.id desc`,
  },
  permintaan: {
    label: "Order mingguan",
    sql: `select o.minggu, km.nama as komoditas, v.nama as varietas, o.kg_order, o.catatan from permintaan o
      join varietas v on v.id = o.varietas_id join komoditas km on km.id = v.komoditas_id order by o.minggu desc`,
  },
  tanam: {
    label: "Riwayat tanam per bedeng",
    sql: `select t.id, k.nama as kebun, b.kode as bedeng, km.nama as komoditas, v.nama as varietas, t.peran, t.tanggal_tanam,
      t.jumlah_tanaman, t.porsi_bedeng, t.status, t.tanggal_selesai, t.alasan_selesai, t.batch_id as batch_rencana
      from tanam t join bedeng b on b.id = t.bedeng_id join kebun k on k.id = b.kebun_id
      join varietas v on v.id = t.varietas_id join komoditas km on km.id = v.komoditas_id order by t.tanggal_tanam desc`,
  },
  cek_hidup: {
    label: "Cek hidup",
    sql: `select c.tanggal, b.kode as bedeng, v.nama as varietas, c.persen_hidup, c.tindakan, c.catatan from cek_hidup c
      join tanam t on t.id = c.tanam_id join bedeng b on b.id = t.bedeng_id join varietas v on v.id = t.varietas_id order by c.tanggal desc`,
  },
  benih: {
    label: "Stok benih per batch",
    sql: `select bb.kode, km.nama as komoditas, v.nama as varietas, bb.tanggal_beli, bb.sumber, bb.kedaluwarsa, bb.lokasi,
      bb.satuan_asal, bb.jumlah_asal, coalesce((select sum(m.gram) from benih_mutasi m where m.batch_id = bb.id),0) as stok_gram,
      round(coalesce((select sum(m.gram) from benih_mutasi m where m.batch_id = bb.id),0) * v.butir_per_gram) as stok_butir
      from benih_batch bb join varietas v on v.id = bb.varietas_id join komoditas km on km.id = v.komoditas_id
      order by bb.kedaluwarsa nulls last, bb.tanggal_beli nulls last`,
  },
  benih_mutasi: {
    label: "Mutasi benih",
    sql: `select m.tanggal, bb.kode as batch, m.jenis, m.gram, k.nama as mitra, m.rencana_batch_id, m.catatan from benih_mutasi m
      join benih_batch bb on bb.id = m.batch_id left join kebun k on k.id = m.kebun_id order by m.tanggal desc, m.id desc`,
  },
  rencana: {
    label: "Rencana tanam & jadwal",
    sql: `select r.id as rencana, km.nama as komoditas, v.nama as varietas, r.status, r.metode_target, r.target_kg_minggu, r.hasil_per_bedeng,
      r.sumber_hasil, r.cara_semai, b.urutan as batch, b.tanggal_semai, b.tanggal_tanam, b.mulai_panen, b.jumlah_bedeng, b.benih_butir, b.benih_gram, b.status as status_batch
      from rencana_tanam r join rencana_batch b on b.rencana_id = r.id join varietas v on v.id = r.varietas_id join komoditas km on km.id = v.komoditas_id
      order by r.id desc, b.urutan`,
  },
  laporan_mitra: {
    label: "Laporan mitra",
    sql: `select l.id, l.tanggal, k.nama as kebun, l.jenis, b.kode as bedeng, l.data::text as isi, l.status, l.catatan_review, l.reviewed_at
      from laporan_mitra l join kebun k on k.id = l.kebun_id left join bedeng b on b.id = l.bedeng_id order by l.created_at desc`,
  },
  varietas: {
    label: "Varietas & acuan tanam",
    sql: `select km.nama as komoditas, v.nama as varietas, v.jarak_tanam, v.cara_semai, v.hari_semai, v.umur_panen_hari, v.lama_panen_minggu,
      v.populasi_per_bedeng, v.hasil_kg_per_bedeng_minggu, v.butir_per_gram, v.cadangan_benih_persen from varietas v join komoditas km on km.id = v.komoditas_id order by 1, 2`,
  },
  bedeng: {
    label: "Daftar bedeng",
    sql: `select b.kode, k.nama as kebun, k.jenis, b.luas_m2, b.aktif from bedeng b join kebun k on k.id = b.kebun_id order by b.kode`,
  },
  pengguna: {
    label: "Pengguna (data pribadi, khusus admin)",
    admin: true,
    sql: `select u.id, u.nama, u.username, u.role, k.nama as kebun, u.telepon, u.aktif, u.persetujuan_pdp_at from users u left join kebun k on k.id = u.kebun_id order by u.id`,
  },
  riwayat: {
    label: "Riwayat perubahan (khusus admin)",
    admin: true,
    sql: `select a.at, u.nama as pengguna, a.aksi, a.tabel, a.record_id, a.sesudah::text as data from audit_log a left join users u on u.id = a.user_id order by a.at desc`,
  },
};

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "﻿";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = v instanceof Date ? v.toISOString() : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
