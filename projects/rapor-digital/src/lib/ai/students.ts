// Pencocokan dan disambiguasi nama siswa di kelas aktif.
// Menggunakan kembali normalizeName dan similarity dari modul pencocokan yang sudah teruji.

import { normalizeName, similarity } from '../ocr/match.ts';

export type ClassRosterStudent = {
  enrollmentId: string;
  nomorUrut: number;
  nama: string;
};

export type StudentResolution =
  | { kind: 'matched'; student: ClassRosterStudent }
  | { kind: 'ambiguous'; query: string; candidates: ClassRosterStudent[] }
  | { kind: 'not_found'; query: string };

function isTokenMatch(queryTokens: readonly string[], studentTokens: readonly string[]): boolean {
  if (queryTokens.length === 0 || studentTokens.length === 0) return false;
  const pool = [...studentTokens];
  for (const qt of queryTokens) {
    const idx = pool.findIndex((st) => st === qt || (qt.length >= 3 && st.startsWith(qt)));
    if (idx < 0) return false;
    pool.splice(idx, 1);
  }
  return true;
}

export function resolveStudentName(
  rawQuery: string,
  roster: readonly ClassRosterStudent[],
): StudentResolution {
  const qNorm = normalizeName(rawQuery);
  if (!qNorm) return { kind: 'not_found', query: rawQuery };

  // 1. Kecocokan persis nama lengkap
  const exactMatches = roster.filter((s) => normalizeName(s.nama) === qNorm);
  if (exactMatches.length === 1) {
    return { kind: 'matched', student: exactMatches[0] };
  }
  if (exactMatches.length > 1) {
    return { kind: 'ambiguous', query: rawQuery, candidates: exactMatches };
  }

  // 2. Kecocokan token/awalan (mis. "Aditya" -> "Aditya Pratama", "Siti" -> banyak calon)
  const qTokens = qNorm.split(' ');
  const tokenMatches = roster.filter((s) => isTokenMatch(qTokens, normalizeName(s.nama).split(' ')));
  if (tokenMatches.length === 1) {
    return { kind: 'matched', student: tokenMatches[0] };
  }
  if (tokenMatches.length > 1) {
    return { kind: 'ambiguous', query: rawQuery, candidates: tokenMatches };
  }

  // 3. Pencocokan kemiripan (typo ringan)
  const scored = roster
    .map((s) => ({ student: s, sim: similarity(rawQuery, s.nama) }))
    .filter((x) => x.sim >= 0.72)
    .sort((a, b) => b.sim - a.sim || a.student.nomorUrut - b.student.nomorUrut);

  if (scored.length === 0) {
    return { kind: 'not_found', query: rawQuery };
  }
  if (scored.length === 1) {
    if (scored[0].sim >= 0.82) return { kind: 'matched', student: scored[0].student };
    return { kind: 'ambiguous', query: rawQuery, candidates: [scored[0].student] };
  }

  const best = scored[0].sim;
  const second = scored[1].sim;
  if (best >= 0.88 && best - second >= 0.15) {
    return { kind: 'matched', student: scored[0].student };
  }
  const close = scored.filter((x) => best - x.sim <= 0.14).slice(0, 5).map((x) => x.student);
  return { kind: 'ambiguous', query: rawQuery, candidates: close };
}
