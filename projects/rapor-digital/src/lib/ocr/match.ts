// Mencocokkan nama hasil baca foto dengan daftar siswa kelas. Fungsi murni.
// Prinsip: salah mencocokkan lebih berbahaya daripada tidak mencocokkan. Hanya kecocokan yang
// sangat yakin yang diberi tingkat "exact"/"confident"; sisanya wajib diperiksa pengguna.

export type RosterEntry = { id: string; nama: string };
export type MatchLevel = 'exact' | 'confident' | 'weak' | 'none';
export type NameMatch = {
  studentId: string | null; // saran siswa (juga untuk level weak, sebagai isian awal yang harus diperiksa)
  similarity: number;       // 0..1
  margin: number;           // selisih dengan calon terbaik kedua
  level: MatchLevel;
  conflict: boolean;        // calon terbaiknya sudah dipakai baris lain
};

// Dua jalur "yakin". Salah-orang paling mungkin terjadi pada nama yang saling mirip, dan itu ditangkap
// oleh selisih dengan calon kedua, bukan oleh kemiripan mutlak. Karena itu kemiripan yang lebih rendah
// (nama pendek yang salah satu hurufnya meleset) hanya diterima bila selisihnya jauh lebih besar.
export const CONFIDENT_MIN = 0.92;
export const CONFIDENT_MARGIN = 0.1;
export const CONFIDENT_LOW_MIN = 0.85;
export const CONFIDENT_LOW_MARGIN = 0.25;
export const WEAK_MIN = 0.72;

export function normalizeName(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

const ratio = (a: string, b: string) => (a.length === 0 && b.length === 0 ? 1 : 1 - levenshtein(a, b) / Math.max(a.length, b.length));

/** Kemiripan dua nama (0..1). Urutan kata ditukar maksimal 0,97; singkatan/awalan maksimal 0,85. */
export function similarity(rawA: string, rawB: string): number {
  const a = normalizeName(rawA), b = normalizeName(rawB);
  if (a === '' || b === '') return 0;
  if (a === b) return 1;
  const ta = a.split(' '), tb = b.split(' ');
  const sortedA = [...ta].sort().join(' '), sortedB = [...tb].sort().join(' ');
  const reorder = sortedA === sortedB ? 0.97 : ratio(sortedA, sortedB); // kata sama, urutan berbeda: 0,97
  // awalan: setiap kata di nama yang lebih pendek adalah awal dari sebuah kata di nama yang lain
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  const pool = [...long];
  let hit = 0;
  for (const t of short) {
    const k = pool.findIndex((w) => w.startsWith(t));
    if (k >= 0) { hit++; pool.splice(k, 1); }
  }
  const prefix = (hit / long.length) * 0.85;
  return Math.max(ratio(a, b), reorder, prefix);
}

export function matchNames(ocrNames: readonly string[], roster: readonly RosterEntry[]): NameMatch[] {
  const sims = ocrNames.map((n) => roster.map((r) => similarity(n, r.nama)));
  const out: NameMatch[] = ocrNames.map((_, i) => {
    const sorted = [...sims[i]].sort((x, y) => y - x);
    const best = sorted[0] ?? 0, second = sorted[1] ?? 0;
    return { studentId: null, similarity: best, margin: best - second, level: 'none', conflict: false };
  });

  // Penugasan serakah menurut kemiripan tertinggi: satu siswa hanya untuk satu baris.
  const pairs: { i: number; j: number; s: number }[] = [];
  sims.forEach((row, i) => row.forEach((s, j) => { if (s >= WEAK_MIN) pairs.push({ i, j, s }); }));
  pairs.sort((x, y) => y.s - x.s || x.i - y.i);
  const rowDone = new Set<number>(), studentTaken = new Set<number>();
  for (const { i, j, s } of pairs) {
    if (rowDone.has(i)) continue;
    if (studentTaken.has(j)) { if (out[i].studentId === null) out[i].conflict = true; continue; }
    rowDone.add(i); studentTaken.add(j);
    const m = out[i];
    m.studentId = roster[j].id;
    m.similarity = s;
    const confident = (s >= CONFIDENT_MIN && m.margin >= CONFIDENT_MARGIN) || (s >= CONFIDENT_LOW_MIN && m.margin >= CONFIDENT_LOW_MARGIN);
    const level: MatchLevel = s === 1 && m.margin > 0 ? 'exact' : confident ? 'confident' : 'weak';
    m.level = level;
  }
  return out;
}
