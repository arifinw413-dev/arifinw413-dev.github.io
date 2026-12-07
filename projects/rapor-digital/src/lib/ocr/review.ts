// Menyusun tabel pemeriksaan dari hasil baca foto. Fungsi murni.
// Tidak ada yang disimpan ke nilai di sini: hasilnya hanya bahan peninjauan pengguna.
import { parseScoreInput } from '../scores/parse.ts';
import { matchNames, normalizeName, type RosterEntry } from './match.ts';
import type { VisionResult } from './vision.ts';

export type ReviewRow = {
  rowNo: number;
  rawName: string;
  rawValue: string;
  studentId: string | null;     // saran siswa (isian awal)
  nilai: number | null;
  confidence: number;           // kemiripan nama 0..1
  status: 'ready' | 'check';
  reasons: string[];            // alasan perlu dicek
  overwrites: number | null;    // nilai lama yang akan ditimpa (informasi, tidak memblokir)
};
export type Review = { rows: ReviewRow[]; missingStudents: RosterEntry[]; warnings: string[] };

/** Peringatan bila TP yang terbaca di foto tampak berbeda dari TP yang dipilih pengguna. Hanya informasi. */
export function tpMismatchWarning(read: string | null, goal: { urutan: number; teks: string }): string | null {
  if (!read) return null;
  const num = /\bTP\s*[-.:]?\s*(\d{1,2})\b/i.exec(read);
  if (num) return Number(num[1]) === goal.urutan ? null : `Foto menyebut TP ${num[1]}, sedangkan TP yang Anda pilih adalah TP ${goal.urutan}.`;
  const words = (x: string) => new Set(normalizeName(x).split(' ').filter((w) => w.length > 3));
  const a = words(read), b = words(goal.teks);
  if (a.size >= 3 && b.size > 0) {
    const overlap = [...a].filter((w) => b.has(w)).length / Math.min(a.size, b.size);
    if (overlap < 0.3) return `Teks TP pada foto (“${read.slice(0, 80)}”) tampak berbeda dari TP yang Anda pilih. Pastikan TP-nya benar.`;
  }
  return null;
}

export function buildReview(
  vision: VisionResult, roster: readonly RosterEntry[], existing: Readonly<Record<string, number>>,
  goal?: { urutan: number; teks: string },
): Review {
  const matches = matchNames(vision.rows.map((r) => r.name), roster);
  const multi = vision.scoreColumns > 1;
  const warnings: string[] = [];
  if (multi) warnings.push(`Foto memuat ${vision.scoreColumns} kolom nilai. Pastikan nilai yang terbaca adalah kolom yang benar.`);
  if (vision.rows.length === 0) warnings.push('Tidak ada baris yang terbaca dari foto.');
  const tpWarn = goal ? tpMismatchWarning(vision.tujuanPembelajaran, goal) : null;
  if (tpWarn) warnings.push(tpWarn);
  if (vision.rows.length > roster.length * 1.5 && roster.length > 0) warnings.push('Baris terbaca jauh lebih banyak dari jumlah siswa kelas. Periksa foto.');

  const rows: ReviewRow[] = vision.rows.map((v, i) => {
    const m = matches[i];
    const reasons: string[] = [];

    if (m.level === 'weak') reasons.push('Nama kurang cocok, periksa pilihan siswa');
    if (m.level === 'none') reasons.push(m.conflict ? 'Nama mirip siswa yang sudah dipakai baris lain' : 'Nama tidak cocok dengan siswa mana pun');

    const parsed = parseScoreInput(v.scoreText);
    let nilai: number | null = null;
    if (parsed.kind === 'value') nilai = parsed.value;
    else if (parsed.kind === 'empty') reasons.push('Nilai kosong');
    else reasons.push(`Nilai tidak terbaca (“${v.scoreText}”)`);
    if (!v.legible) reasons.push('Tulisan sulit dibaca');
    if (multi) reasons.push('Ada beberapa kolom nilai');
    if (v.note) reasons.push(`Catatan: ${v.note}`);

    const prev = m.studentId ? existing[m.studentId] : undefined;
    return {
      rowNo: i + 1,
      rawName: v.name,
      rawValue: v.scoreText,
      studentId: m.studentId,
      nilai,
      confidence: Math.round(m.similarity * 1000) / 1000,
      status: reasons.length === 0 ? 'ready' : 'check',
      reasons,
      overwrites: prev !== undefined && prev !== nilai ? prev : null,
    };
  });

  const seen = new Set(rows.map((r) => r.studentId).filter((x): x is string => x !== null));
  return { rows, missingStudents: roster.filter((r) => !seen.has(r.id)), warnings };
}
