// Mencari siswa dari nama yang diketik pengguna. Deterministik; tidak ada AI di sini.
// (normalizeName/similarity sengaja disalin kecil di sini agar modul ini tidak bergantung pada modul OCR.)
import type { RosterStudent } from './types.ts';

export function normalizeName(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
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

export function similarity(rawA: string, rawB: string): number {
  const a = normalizeName(rawA), b = normalizeName(rawB);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const sort = (x: string) => x.split(' ').sort().join(' ');
  return Math.max(ratio(a, b), ratio(sort(a), sort(b)));
}

export type NameResolution =
  | { status: 'resolved'; id: string }
  | { status: 'ambiguous'; candidates: RosterStudent[] }  // beberapa siswa cocok: pengguna harus memilih
  | { status: 'weak'; candidates: RosterStudent[] }       // mirip tetapi tidak pasti: minta konfirmasi
  | { status: 'not_found' };

const CAP = 6;

export function resolveName(query: string, roster: readonly RosterStudent[]): NameResolution {
  const q = normalizeName(query);
  if (q === '') return { status: 'not_found' };
  const normed = roster.map((r) => ({ r, n: normalizeName(r.nama) }));
  const pick = (list: typeof normed): NameResolution =>
    list.length === 1 ? { status: 'resolved', id: list[0].r.id } : { status: 'ambiguous', candidates: list.slice(0, CAP).map((x) => x.r) };

  const exact = normed.filter((x) => x.n === q);
  if (exact.length > 0) return pick(exact);

  const qt = q.split(' ');
  // 1) semua kata yang diketik adalah kata utuh dalam nama; 2) atau awalan kata (min. 3 huruf)
  const wholeWords = normed.filter((x) => { const nt = x.n.split(' '); return qt.every((t) => nt.includes(t)); });
  if (wholeWords.length > 0) return pick(wholeWords);
  const prefixes = normed.filter((x) => { const nt = x.n.split(' '); return qt.every((t) => nt.some((w) => w === t || (t.length >= 3 && w.startsWith(t)))); });
  if (prefixes.length > 0) return pick(prefixes);

  const scored = normed.map((x) => ({ r: x.r, s: similarity(q, x.n) })).sort((a, b) => b.s - a.s);
  const [top, second] = scored;
  if (top && top.s >= 0.9 && top.s - (second?.s ?? 0) >= 0.1) return { status: 'resolved', id: top.r.id };
  const near = scored.filter((x) => x.s >= 0.72).slice(0, 3).map((x) => x.r);
  return near.length > 0 ? { status: 'weak', candidates: near } : { status: 'not_found' };
}

export type SubjectResolution =
  | { status: 'resolved'; id: string }
  | { status: 'ambiguous'; candidates: { id: string; nama: string }[] }
  | { status: 'not_found' };

/** Mencari mata pelajaran dari sebutan pengguna ("matematika", "seni"). Sebutan yang cocok ke beberapa mapel = ambigu. */
export function resolveSubject(mention: string, subjects: readonly { id: string; nama: string }[]): SubjectResolution {
  const q = normalizeName(mention);
  if (q === '') return { status: 'not_found' };
  const n = subjects.map((s) => ({ s, n: normalizeName(s.nama) }));
  const exact = n.filter((x) => x.n === q);
  if (exact.length === 1) return { status: 'resolved', id: exact[0].s.id };
  const contains = n.filter((x) => x.n.includes(q) || q.includes(x.n));
  if (contains.length === 1) return { status: 'resolved', id: contains[0].s.id };
  if (contains.length > 1) return { status: 'ambiguous', candidates: contains.map((x) => x.s) };
  const best = n.map((x) => ({ s: x.s, v: similarity(q, x.n) })).sort((a, b) => b.v - a.v);
  if (best[0] && best[0].v >= 0.85 && best[0].v - (best[1]?.v ?? 0) >= 0.1) return { status: 'resolved', id: best[0].s.id };
  return { status: 'not_found' };
}
