// Memvalidasi keluaran mentah model menjadi Intent. Model hanya PENAFSIR bahasa; di sini semua klaimnya
// diperiksa terhadap kalimat asli pengguna, sehingga model yang berhalusinasi tidak bisa mengubah apa pun:
//  - angka (nilai, selisih, ambang, TP) harus benar-benar ada di kalimat
//  - nama siswa harus benar-benar ada di kalimat
//  - arah (naik/turun) dan jenis (ubah ke / tambah) harus konsisten dengan kata-kata di kalimat
import { extractNumbers, numberAppears } from './numbers.ts';
import { normalizeName } from './names.ts';
import { QUERY_KINDS, type Intent, type QueryKind } from './types.ts';

export const ACTIONS = ['set_scores', 'adjust_scores', 'query', 'unsupported'] as const;

const INCREASE = /\b(naikkan|menaikkan|naik|tambah|tambahkan|menambah|menambahkan|plus|bonus)\b/i;
const DECREASE = /\b(turunkan|menurunkan|turun|kurangi|mengurangi|kurangkan|potong|minus)\b/i;
const SET_PATTERN = /\b(menjadi|jadi|diubah\s+ke|diganti\s+(?:jadi|menjadi|dengan)|bernilai|ke\s+nilai)\b|=/i;
const FINAL_GRADE = /nilai\s+(akhir|rapor|raport)/i;
const WRITE_VERB = /\b(ubah|mengubah|ganti|mengganti|set|atur|koreksi|revisi|perbaiki|edit|naikkan|turunkan|tambah\w*|kurang\w*|kurangi)\b/i;
const READ_VERB = /\b(tampilkan|tunjukkan|lihat|berapa|siapa|rata|daftar|rekap|cek)\b/i;

/** Perintah mengubah NILAI AKHIR (bukan nilai TP): aplikasi menghitungnya dari rata-rata TP, jadi tidak boleh diubah langsung. */
export function looksLikeFinalGradeEdit(message: string): boolean {
  return FINAL_GRADE.test(message) && WRITE_VERB.test(message) && !READ_VERB.test(message);
}

export type ValidationResult = { ok: true; intent: Intent } | { ok: false; reason: string };
const fail = (reason: string): ValidationResult => ({ ok: false, reason });

const asNum = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^-?\d+(?:[.,]\d+)?$/.test(v.trim())) return Number(v.trim().replace(',', '.'));
  return null;
};
const asStr = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() !== '' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : null);

export function validateIntent(raw: unknown, message: string): ValidationResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return fail('Keluaran model bukan objek JSON');
  const o = raw as Record<string, unknown>;
  const action = o.action;
  if (typeof action !== 'string' || !(ACTIONS as readonly string[]).includes(action)) return fail('Jenis tindakan tidak dikenal');
  if (action === 'unsupported') return { ok: true, intent: { action: 'unsupported' } };

  const nums = extractNumbers(message);
  const msgNorm = normalizeName(message);
  const inMessage = (name: string) => { const n = normalizeName(name); return n !== '' && msgNorm.includes(n); };

  // TP
  let tp: number | null = null;
  if (o.tp !== null && o.tp !== undefined) {
    const t = asNum(o.tp);
    if (t === null || !Number.isInteger(t) || t < 1 || t > 99) return fail('Nomor TP tidak valid');
    if (!numberAppears(t, nums)) return fail('Nomor TP tidak ada di perintah');
    tp = t;
  }
  // Mapel (bila tidak ada di kalimat, diabaikan, bukan ditolak: konteks halaman yang dipakai)
  const subjectRaw = asStr(o.subject, 60);
  const subject = subjectRaw && inMessage(subjectRaw) ? subjectRaw : null;

  const allStudents = o.all_students === true;
  const names: string[] = [];
  if (Array.isArray(o.names)) {
    if (o.names.length > 40) return fail('Terlalu banyak nama');
    for (const n of o.names) {
      const s = asStr(n, 80);
      if (!s) continue;
      if (!inMessage(s)) return fail(`Nama "${s}" tidak ada di perintah`);
      if (!names.includes(s)) names.push(s);
    }
  }
  if (allStudents && names.length > 0) return fail('Perintah menyebut semua siswa sekaligus nama tertentu');

  // Angka yang diklaim model harus ada di kalimat
  const num = (v: unknown, label: string): { v: number | null; err?: string } => {
    if (v === null || v === undefined) return { v: null };
    const n = asNum(v);
    if (n === null) return { v: null, err: `${label} bukan angka` };
    if (!numberAppears(Math.abs(n), nums)) return { v: null, err: `${label} ${n} tidak ada di perintah` };
    return { v: n };
  };

  if (action === 'query') {
    const q = o.query;
    if (typeof q !== 'string' || !(QUERY_KINDS as readonly string[]).includes(q)) return fail('Jenis pertanyaan tidak dikenal');
    const th = num(o.threshold, 'Ambang');
    if (th.err) return fail(th.err);
    if ((q === 'below' || q === 'above') && th.v === null) return fail('Ambang nilai tidak disebut');
    if (q === 'student' && names.length === 0) return fail('Nama siswa tidak disebut');
    return { ok: true, intent: { action: 'query', query: q as QueryKind, tp, subject, threshold: th.v, names } };
  }

  const inc = INCREASE.test(message), dec = DECREASE.test(message), hasSet = SET_PATTERN.test(message);

  if (action === 'set_scores') {
    // Pagar terpenting: "Naikkan semua nilai 5 poin" tidak boleh dibaca sebagai "ubah semua nilai menjadi 5".
    if ((inc || dec) && !hasSet) return fail('Perintah tampak menambah/mengurangi nilai, bukan mengubahnya ke angka tertentu');
    const assignments: { name: string; value: number }[] = [];
    if (Array.isArray(o.assignments)) {
      if (o.assignments.length > 40) return fail('Terlalu banyak nama');
      for (const a of o.assignments) {
        if (typeof a !== 'object' || a === null) continue;
        const r = a as Record<string, unknown>;
        const name = asStr(r.name, 80);
        if (!name) continue;
        if (!inMessage(name)) return fail(`Nama "${name}" tidak ada di perintah`);
        const v = num(r.value, 'Nilai');
        if (v.err || v.v === null) return fail(v.err ?? 'Nilai tidak disebut');
        assignments.push({ name, value: v.v });
      }
    }
    const common = num(o.value, 'Nilai');
    if (common.err) return fail(common.err);
    if (assignments.length > 0) {
      if (allStudents) return fail('Perintah menyebut semua siswa sekaligus nama tertentu');
      return { ok: true, intent: { action: 'set_scores', tp, subject, allStudents: false, value: null, assignments } };
    }
    if (common.v === null) return fail('Nilai baru tidak disebut');
    if (allStudents) return { ok: true, intent: { action: 'set_scores', tp, subject, allStudents: true, value: common.v, assignments: [] } };
    if (names.length === 0) return fail('Siswa yang diubah tidak disebut');
    return { ok: true, intent: { action: 'set_scores', tp, subject, allStudents: false, value: null, assignments: names.map((name) => ({ name, value: common.v as number })) } };
  }

  // adjust_scores
  if (inc && dec) return fail('Perintah memuat kata menambah sekaligus mengurangi');
  if (!inc && !dec) return fail('Tidak ada kata yang menunjukkan menambah atau mengurangi');
  if (hasSet) return fail('Perintah ambigu: mengubah ke angka tertentu atau menambah/mengurangi?');
  const d = num(o.delta, 'Selisih');
  if (d.err || d.v === null || d.v === 0) return fail(d.err ?? 'Selisih nilai tidak disebut');
  if ((inc && d.v < 0) || (dec && d.v > 0)) return fail('Arah selisih tidak sesuai kata di perintah');
  if (!allStudents && names.length === 0) return fail('Siswa yang diubah tidak disebut');
  return { ok: true, intent: { action: 'adjust_scores', tp, subject, allStudents, names, delta: d.v } };
}
