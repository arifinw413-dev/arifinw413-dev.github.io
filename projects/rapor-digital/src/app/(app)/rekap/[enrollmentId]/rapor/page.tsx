import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/scores/parse.ts';
import { religionSubjectName } from '@/lib/results/religion.ts';
import RaporPrintView, { type RaporCocoRow, type RaporData, type RaporExtraRow, type RaporSubjectRow } from '@/components/RaporPrintView';

type SP = { kelas?: string; smt?: string };

const SEMESTER_WORDS: Record<number, string> = { 1: '1 (satu)', 2: '2 (dua)' };

const PHRASES_HIGH = [
  'sangat menguasai dalam',
  'menunjukkan penguasaan yang sangat baik dalam',
  'memiliki kemampuan yang sangat baik dalam',
  'sangat menonjol dalam',
  'menunjukkan pemahaman yang baik dalam',
  'sangat terampil dalam',
];

const PHRASES_LOW = [
  'perlu bimbingan dalam',
  'perlu pendampingan lebih lanjut dalam',
  'masih perlu mengasah kemampuan dalam',
  'memerlukan bantuan tambahan dalam',
  'perlu terus berlatih dalam',
  'perlu penguatan lebih lanjut dalam',
];

function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function varyCapaian(
  tinggi: string | null | undefined,
  rendah: string | null | undefined,
  seed: string,
  sumberDeskripsi?: 'auto' | 'manual',
): string {
  let t = (tinggi ?? '').trim();
  let r = (rendah ?? '').trim();

  // Bila hasil editan manual guru, tampilkan persis sesuai ketikan guru
  if (sumberDeskripsi === 'manual') {
    return [t, r].filter(Boolean).join(' ');
  }

  const h = hashSeed(seed);
  const pickHi = PHRASES_HIGH[h % PHRASES_HIGH.length];
  const pickLo = PHRASES_LOW[(h >> 3) % PHRASES_LOW.length];

  if (t) {
    t = t.replace(/\b(sangat menguasai dalam|menunjukkan penguasaan dalam)\b/i, pickHi);
  }
  if (r) {
    r = r.replace(/\b(perlu bimbingan dalam|perlu bantuan dalam)\b/i, pickLo);
    if (t && r.startsWith('Ananda ')) {
      const connectors = ['Di sisi lain, ', 'Namun demikian, ', 'Selanjutnya, '];
      const conn = connectors[(h >> 5) % connectors.length];
      r = conn + r;
    }
  }
  return [t, r].filter(Boolean).join(' ');
}

function formatTanggalIndonesia(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default async function RaporSiswaPage({
  params,
  searchParams,
}: {
  params: Promise<{ enrollmentId: string }>;
  searchParams: Promise<SP>;
}) {
  const { enrollmentId } = await params;
  const sp = await searchParams;
  if (!isUuid(enrollmentId) || !isUuid(sp.kelas) || !isUuid(sp.smt)) return notFound();
  const classId = sp.kelas;
  const termId = sp.smt;
  const supabase = await createClient();

  const [
    { data: enr },
    { data: cls },
    { data: term },
    { data: school },
    { data: subs },
    { data: resRows },
    { data: cocoSetup },
    { data: cocoAss },
    { data: dims },
    { data: subdims },
    { data: kaih },
    { data: classExtras },
    { data: extraAss },
    { data: att },
    { data: rc },
  ] = await Promise.all([
    supabase.from('enrollments').select('id,students(nama,nisn,agama,alamat,ortu_jalan)').eq('id', enrollmentId).eq('class_id', classId).maybeSingle(),
    supabase.from('classes').select('nama_tampil,fase,naik_ke_label,academic_years(label),teachers(nama,nip)').eq('id', classId).maybeSingle(),
    supabase.from('terms').select('semester,tanggal_rapor').eq('id', termId).maybeSingle(),
    supabase.from('school_profile').select('nama,alamat,kota_tanda_tangan,kepala_sekolah_nama,kepala_sekolah_nip').eq('id', 1).maybeSingle(),
    supabase.from('class_subjects').select('id,nama_tampil,section,subjects(is_religion)').eq('class_id', classId).eq('is_active', true).order('sort_order'),
    supabase.from('subject_results').select('class_subject_id,nilai_akhir,deskripsi_tinggi,deskripsi_rendah,sumber_deskripsi').eq('enrollment_id', enrollmentId).eq('term_id', termId),
    supabase.from('coco_setups').select('dim1_id,subdim1_id,dim2_id,subdim2_id,kaih_group1,kaih_group2').eq('class_id', classId).eq('term_id', termId).maybeSingle(),
    supabase.from('coco_assessments').select('predikat_dim1,predikat_dim2,kaih_level1,kaih_level2,kegiatan_lain').eq('enrollment_id', enrollmentId).eq('term_id', termId).maybeSingle(),
    supabase.from('profile_dimensions').select('id,nama'),
    supabase.from('profile_subdimensions').select('id,nama'),
    supabase.from('kaih_habits').select('id,nama'),
    supabase.from('class_extracurriculars').select('slot,extracurriculars(nama)').eq('class_id', classId).order('slot'),
    supabase.from('extra_assessments').select('slot,predikat,deskripsi').eq('enrollment_id', enrollmentId).eq('term_id', termId),
    supabase.from('attendance').select('sakit,izin,alpa').eq('enrollment_id', enrollmentId).eq('term_id', termId).maybeSingle(),
    supabase.from('report_cards').select('saran_guru,keputusan,tanggal_cetak').eq('enrollment_id', enrollmentId).eq('term_id', termId).maybeSingle(),
  ]);

  const student = (enr as unknown as { students: { nama: string; nisn: string | null; agama: string | null; alamat: string | null; ortu_jalan: string | null } | null } | null)?.students;
  if (!enr || !student || !cls || !term) return notFound();

  const classObj = cls as unknown as {
    nama_tampil: string;
    fase: string | null;
    naik_ke_label: string | null;
    academic_years: { label: string } | null;
    teachers: { nama: string; nip: string | null } | null;
  };
  const termObj = term as { semester: number; tanggal_rapor: string | null };
  const schoolObj = (school ?? {
    nama: '-',
    alamat: '-',
    kota_tanda_tangan: '',
    kepala_sekolah_nama: '-',
    kepala_sekolah_nip: '-',
  }) as {
    nama: string;
    alamat: string | null;
    kota_tanda_tangan: string | null;
    kepala_sekolah_nama: string | null;
    kepala_sekolah_nip: string | null;
  };

  // Mapel & Hasil
  const resultMap = new Map(
    ((resRows ?? []) as { class_subject_id: string; nilai_akhir: number | null; deskripsi_tinggi: string | null; deskripsi_rendah: string | null; sumber_deskripsi?: 'auto' | 'manual' }[])
      .map((r) => [r.class_subject_id, r]),
  );
  const subjectList = (subs ?? []) as unknown as {
    id: string;
    nama_tampil: string;
    section: 'utama' | 'mulok';
    subjects: { is_religion: boolean } | null;
  }[];

  const utama: RaporSubjectRow[] = [];
  const mulok: RaporSubjectRow[] = [];
  let noCounter = 1;
  for (const s of subjectList) {
    const r = resultMap.get(s.id);
    const nama = s.subjects?.is_religion ? religionSubjectName(student.agama) : s.nama_tampil;
    const capaian = varyCapaian(r?.deskripsi_tinggi, r?.deskripsi_rendah, `${enrollmentId}:${s.id}`, r?.sumber_deskripsi);
    const row: RaporSubjectRow = {
      no: noCounter++,
      nama,
      nilaiAkhir: r?.nilai_akhir ?? null,
      capaian,
    };
    if (s.section === 'mulok') mulok.push(row);
    else utama.push(row);
  }

  // Kokurikuler
  const dimMap = new Map(((dims ?? []) as { id: string; nama: string }[]).map((d) => [d.id, d.nama]));
  const subdimMap = new Map(((subdims ?? []) as { id: string; nama: string }[]).map((sd) => [sd.id, sd.nama]));
  const kaihMap = new Map(((kaih ?? []) as { id: string; nama: string }[]).map((k) => [k.id, k.nama]));
  const cs = cocoSetup as { dim1_id: string | null; subdim1_id: string | null; dim2_id: string | null; subdim2_id: string | null; kaih_group1: string[]; kaih_group2: string[] } | null;
  const ca = cocoAss as { predikat_dim1: string | null; predikat_dim2: string | null; kaih_level1: string | null; kaih_level2: string | null; kegiatan_lain: string | null } | null;

  const lintasParts: string[] = [];
  if (ca?.predikat_dim1 && cs?.dim1_id) {
    lintasParts.push(`${ca.predikat_dim1} dalam ${dimMap.get(cs.dim1_id) ?? ''}${cs.subdim1_id ? ' ' + (subdimMap.get(cs.subdim1_id) ?? '') : ''}`.trim());
  }
  if (ca?.predikat_dim2 && cs?.dim2_id) {
    lintasParts.push(`${ca.predikat_dim2} dalam ${dimMap.get(cs.dim2_id) ?? ''}${cs.subdim2_id ? ' ' + (subdimMap.get(cs.subdim2_id) ?? '') : ''}`.trim());
  }
  const lintasKet = lintasParts.length > 0 ? `Ananda ${student.nama} ${lintasParts.join(' dan ')}` : '-';

  const kaihParts: string[] = [];
  if (ca?.kaih_level1 && cs?.kaih_group1?.length) {
    kaihParts.push(`${ca.kaih_level1} ${cs.kaih_group1.map((id) => kaihMap.get(id)).filter(Boolean).join(', ')}`);
  }
  if (ca?.kaih_level2 && cs?.kaih_group2?.length) {
    kaihParts.push(`${ca.kaih_level2} ${cs.kaih_group2.map((id) => kaihMap.get(id)).filter(Boolean).join(', ')}`);
  }

  const kokurikuler: RaporCocoRow[] = [
    { no: 1, kegiatan: 'Lintas Mata Pelajaran', predikat: '', keterangan: lintasKet },
    { no: 2, kegiatan: 'Kebiasaan Anak Indonesia Hebat', predikat: '', keterangan: kaihParts.join(' dan ') || '-' },
    { no: 3, kegiatan: 'Kegiatan Lain', predikat: '', keterangan: ca?.kegiatan_lain || '-' },
  ];

  // Ekstrakurikuler
  const extraSlotMap = new Map(
    ((classExtras ?? []) as unknown as { slot: number; extracurriculars: { nama: string } | null }[])
      .map((ce) => [ce.slot, ce.extracurriculars?.nama ?? '-']),
  );
  const extraAssMap = new Map(
    ((extraAss ?? []) as { slot: number; predikat: string | null; deskripsi: string | null }[])
      .map((ea) => [ea.slot, ea]),
  );
  const ekstrakurikuler: RaporExtraRow[] = [];
  let exNo = 1;
  for (const [slot, nama] of extraSlotMap.entries()) {
    const ea = extraAssMap.get(slot);
    ekstrakurikuler.push({
      no: exNo++,
      nama,
      predikat: ea?.predikat ?? '-',
      keterangan: ea?.deskripsi ?? '-',
    });
  }

  // Kehadiran & Keputusan
  const attObj = (att ?? { sakit: 0, izin: 0, alpa: 0 }) as { sakit: number; izin: number; alpa: number };
  const rcObj = rc as { saran_guru: string | null; keputusan: string | null; tanggal_cetak: string | null } | null;

  let keputusanText: string | null = null;
  if (termObj.semester === 2) {
    if (rcObj?.keputusan === 'tinggal') {
      keputusanText = `Berdasarkan hasil penilaian semester 1 dan 2 dinyatakan Tinggal di kelas ${classObj.nama_tampil}`;
    } else if (rcObj?.keputusan === 'naik' || classObj.naik_ke_label) {
      keputusanText = `Berdasarkan hasil penilaian semester 1 dan 2 dinyatakan Naik ke kelas ${classObj.naik_ke_label ?? '-'}`;
    }
  }

  const kota = schoolObj.kota_tanda_tangan || '';
  const tgl = formatTanggalIndonesia(rcObj?.tanggal_cetak ?? termObj.tanggal_rapor);
  const kotaTanggal = [kota, tgl].filter(Boolean).join(', ') || '-';

  const data: RaporData = {
    backHref: `/rekap/${enrollmentId}?${new URLSearchParams({ kelas: classId, smt: termId })}`,
    namaSiswa: student.nama,
    nisn: student.nisn ?? '-',
    kelas: classObj.nama_tampil,
    fase: classObj.fase ?? '-',
    semesterLabel: SEMESTER_WORDS[termObj.semester] ?? String(termObj.semester),
    semesterNumber: termObj.semester,
    tahunPelajaran: classObj.academic_years?.label ?? '-',
    sekolah: schoolObj.nama,
    alamat: student.alamat || student.ortu_jalan || schoolObj.alamat || '-',
    utama,
    mulok,
    kokurikuler,
    ekstrakurikuler,
    kehadiran: attObj,
    saranGuru: rcObj?.saran_guru ?? '-',
    keputusan: keputusanText,
    kotaTanggal,
    waliKelasNama: classObj.teachers?.nama ?? '-',
    waliKelasNip: classObj.teachers?.nip ?? '-',
    kepalaSekolahNama: schoolObj.kepala_sekolah_nama ?? '-',
    kepalaSekolahNip: schoolObj.kepala_sekolah_nip ?? '-',
  };

  return <RaporPrintView data={data} />;
}
