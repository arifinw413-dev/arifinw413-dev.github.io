// Menyusun rencana perubahan nilai (pratinjau). Murni dan deterministik: tidak ada AI, tidak ada database.
// Semua aturan keamanan perubahan nilai ada di sini dan diulang oleh fungsi database saat diterapkan.
import type { AdjustIntent, GoalInfo, PlanItem, RosterStudent, ScoreIndex, SetIntent } from './types.ts';

export type PlanResult =
  | { kind: 'preview'; items: PlanItem[]; notes: string[] }
  | { kind: 'error'; text: string };

const cents = (v: number) => Math.round(v * 100);
const fromCents = (c: number) => c / 100;
export const fmt = (n: number | null) => (n === null ? '–' : String(Math.round(n * 100) / 100).replace('.', ','));
const hasTooManyDecimals = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) > 1e-6;

export function buildChangePlan(args: {
  intent: SetIntent | AdjustIntent;
  goal: GoalInfo;
  roster: readonly RosterStudent[];
  scores: ScoreIndex;
  /** nama yang diketik pengguna -> id siswa (hasil resolusi nama); wajib untuk setiap nama di intent */
  nameToId: Readonly<Record<string, string>>;
}): PlanResult {
  const { intent, goal, roster, scores, nameToId } = args;
  if (roster.length === 0) return { kind: 'error', text: 'Belum ada siswa aktif di kelas ini.' };
  const byId = new Map(roster.map((r) => [r.id, r]));
  const current = (id: string): number | null => scores[id]?.[goal.id] ?? null;
  const notes: string[] = [];

  // ---- target: siswa -> nilai baru
  const target = new Map<string, number>();
  const bad: string[] = [];

  if (intent.action === 'set_scores') {
    const pairs: { id: string; value: number }[] = intent.allStudents
      ? roster.map((r) => ({ id: r.id, value: intent.value as number }))
      : intent.assignments.map((a) => ({ id: nameToId[a.name], value: a.value }));
    for (const p of pairs) {
      if (!p.id || !byId.has(p.id)) return { kind: 'error', text: 'Ada siswa yang tidak terdaftar di kelas aktif. Perubahan dibatalkan.' };
      if (!Number.isFinite(p.value) || p.value < 0 || p.value > 100) bad.push(`${byId.get(p.id)!.nama} (${fmt(p.value)})`);
      else if (hasTooManyDecimals(p.value)) return { kind: 'error', text: 'Nilai maksimal memiliki 2 angka di belakang koma.' };
      const prev = target.get(p.id);
      if (prev !== undefined && prev !== p.value) {
        return { kind: 'error', text: `${byId.get(p.id)!.nama} disebut dua kali dengan nilai berbeda (${fmt(prev)} dan ${fmt(p.value)}). Mohon perjelas perintahnya.` };
      }
      target.set(p.id, p.value);
    }
    if (bad.length > 0) {
      return { kind: 'error', text: `Nilai harus antara 0 dan 100. Tidak valid: ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? ', …' : ''}. Tidak ada yang diubah.` };
    }
  } else {
    if (hasTooManyDecimals(intent.delta)) return { kind: 'error', text: 'Selisih nilai maksimal memiliki 2 angka di belakang koma.' };
    const ids = intent.allStudents ? roster.map((r) => r.id) : intent.names.map((n) => nameToId[n]);
    const skipped: string[] = [];
    for (const id of new Set(ids)) {
      if (!id || !byId.has(id)) return { kind: 'error', text: 'Ada siswa yang tidak terdaftar di kelas aktif. Perubahan dibatalkan.' };
      const old = current(id);
      if (old === null) { skipped.push(byId.get(id)!.nama); continue; } // tidak membuat nilai baru dari ketiadaan
      const next = fromCents(cents(old) + cents(intent.delta));
      if (next < 0 || next > 100) bad.push(`${byId.get(id)!.nama} (${fmt(old)} → ${fmt(next)})`);
      else target.set(id, next);
    }
    if (bad.length > 0) {
      return { kind: 'error', text: `Hasilnya keluar dari rentang 0 sampai 100 untuk: ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? ', …' : ''}. Tidak ada yang diubah.` };
    }
    if (skipped.length > 0) notes.push(`Dilewati karena belum punya nilai TP ${goal.urutan}: ${skipped.slice(0, 8).join(', ')}${skipped.length > 8 ? ', …' : ''}.`);
    if (target.size === 0) return { kind: 'error', text: `Tidak ada nilai TP ${goal.urutan} yang bisa diubah (siswa yang dimaksud belum punya nilai).` };
  }

  // ---- item: hanya yang benar-benar berubah
  const items: PlanItem[] = [];
  let unchanged = 0;
  for (const r of roster) {
    const next = target.get(r.id);
    if (next === undefined) continue;
    const old = current(r.id);
    if (old !== null && cents(old) === cents(next)) { unchanged++; continue; }
    items.push({ enrollmentId: r.id, nomor: r.nomor, nama: r.nama, goalId: goal.id, tpUrutan: goal.urutan, oldValue: old, newValue: next });
  }
  if (items.length === 0) return { kind: 'error', text: 'Tidak ada yang berubah: nilai yang dimaksud sudah sama dengan nilai sekarang.' };
  if (items.length > 100) return { kind: 'error', text: 'Terlalu banyak siswa dalam satu perubahan (maksimal 100).' };
  if (unchanged > 0) notes.push(`${unchanged} siswa sudah bernilai sama dan tidak ikut diubah.`);
  const fresh = items.filter((i) => i.oldValue === null).length;
  if (fresh > 0) notes.push(`${fresh} siswa belum punya nilai TP ${goal.urutan}; nilainya akan dibuat baru.`);
  return { kind: 'preview', items, notes };
}
