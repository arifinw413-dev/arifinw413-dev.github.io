-- Tahap 6: topik manual Pendidikan Agama untuk siswa yang agamanya berbeda dari agama guru (K9).
-- Excel menyimpan hanya topiknya (mis. "Gereja", "Salib"); kalimat dibangun dengan pola yang sama.
alter table subject_results
  add column manual_topik_tinggi text,
  add column manual_topik_rendah text;

comment on column subject_results.manual_topik_tinggi is 'Topik ketikan guru untuk kalimat "sangat menguasai dalam ..." (hanya sumber_deskripsi = manual)';
comment on column subject_results.manual_topik_rendah is 'Topik ketikan guru untuk kalimat "perlu bimbingan dalam ..." (hanya sumber_deskripsi = manual)';
