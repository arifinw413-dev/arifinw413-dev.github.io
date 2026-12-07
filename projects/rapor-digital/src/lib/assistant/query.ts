// Menjawab pertanyaan dari data aplikasi. Semua jawaban dihitung dengan kode, bukan ditulis model,
// sehingga tidak mungkin mengarang data. Memakai aturan nilai akhir yang sama dengan halaman Nilai (gradeOf).
import { gradeOf } from '../scores/calc.ts';
import { fmt } from './plan.ts';
import type { AssistantReply, GoalInfo, QueryIntent, RosterStudent, ScoreIndex } from './types.ts';

const avg = (xs: number[]) => (xs.length === 0 ? null : Math.round((xs.reduce((a, b) => a + cents(b), 0) / xs.length)) / 100);
const cents = (v: number) => Math.round(v * 100);

type Metric = { label: string; of: (id: string) => number | null };

function metricOf(goals: readonly GoalInfo[], scores: ScoreIndex, tp: GoalInfo | null): Metric {
  if (tp) return { label: `nilai TP ${tp.urutan}`, of: (id) => scores[id]?.[tp.id] ?? null };
  const ids = new Set(goals.map((g) => g.id));
  return {
    label: 'nilai akhir mapel (rata-rata semua TP, dibulatkan)',
    of: (id) => gradeOf(Object.entries(scores[id] ?? {}).filter(([g]) => ids.has(g)).map(([, v]) => v)).final,
  };
}

export function answerQuery(args: {
  intent: QueryIntent; subjectName: string; goals: readonly GoalInfo[]; tp: GoalInfo | null;
  roster: readonly RosterStudent[]; scores: ScoreIndex; studentIds: readonly string[];
}): AssistantReply {
  const { intent, subjectName, goals, tp, roster, scores } = args;
  if (roster.length === 0) return { kind: 'text', text: 'Belum ada siswa aktif di kelas ini.' };
  const m = metricOf(goals, scores, tp);
  const where = `${subjectName}, ${m.label}`;
  const rows = roster.map((r) => ({ r, v: m.of(r.id) }));
  const have = rows.filter((x): x is { r: RosterStudent; v: number } => x.v !== null);
  const missing = rows.length - have.length;
  const missingNote = missing > 0 ? `${missing} siswa belum punya nilai dan tidak dihitung.` : undefined;

  switch (intent.query) {
    case 'below':
    case 'above': {
      const th = intent.threshold as number;
      const hit = have.filter((x) => (intent.query === 'below' ? x.v < th : x.v > th)).sort((a, b) => a.v - b.v || a.r.nomor - b.r.nomor);
      const word = intent.query === 'below' ? 'di bawah' : 'di atas';
      if (hit.length === 0) return { kind: 'text', text: `Tidak ada siswa dengan ${m.label} ${word} ${fmt(th)} (${subjectName}).${missingNote ? ' ' + missingNote : ''}` };
      return { kind: 'table', text: `${hit.length} siswa dengan ${m.label} ${word} ${fmt(th)} (${subjectName}):`, title: where,
        columns: ['No', 'Nama', 'Nilai'], rows: hit.map((x) => [x.r.nomor, x.r.nama, fmt(x.v)]), note: missingNote };
    }
    case 'highest':
    case 'lowest': {
      if (have.length === 0) return { kind: 'text', text: `Belum ada ${m.label} untuk ${subjectName}.` };
      const best = intent.query === 'highest' ? Math.max(...have.map((x) => x.v)) : Math.min(...have.map((x) => x.v));
      const hit = have.filter((x) => x.v === best);
      return { kind: 'table', text: `${intent.query === 'highest' ? 'Tertinggi' : 'Terendah'}: ${fmt(best)}${hit.length > 1 ? ` (${hit.length} siswa sama)` : ''}.`, title: where,
        columns: ['No', 'Nama', 'Nilai'], rows: hit.map((x) => [x.r.nomor, x.r.nama, fmt(x.v)]), note: missingNote };
    }
    case 'average': {
      const a = avg(have.map((x) => x.v));
      if (a === null) return { kind: 'text', text: `Belum ada ${m.label} untuk ${subjectName}.` };
      return { kind: 'text', text: `Rata-rata ${m.label} (${subjectName}): ${fmt(a)}, dari ${have.length} siswa.${missingNote ? ' ' + missingNote : ''}` };
    }
    case 'student': {
      const sel = roster.filter((r) => args.studentIds.includes(r.id));
      if (sel.length === 0) return { kind: 'text', text: 'Siswa tidak ditemukan.' };
      const final = (id: string) => metricOf(goals, scores, null).of(id);
      const cols = ['Nama', ...goals.map((g) => `TP ${g.urutan}`), 'Nilai akhir'];
      return { kind: 'table', text: `Nilai ${subjectName}:`, title: subjectName, columns: cols,
        rows: sel.map((r) => [r.nama, ...goals.map((g) => fmt(scores[r.id]?.[g.id] ?? null)), fmt(final(r.id))]) };
    }
    case 'recap_tp': {
      if (goals.length === 0) return { kind: 'text', text: `Belum ada TP untuk ${subjectName}.` };
      const table = goals.map((g) => {
        const vs = roster.map((r) => scores[r.id]?.[g.id]).filter((v): v is number => v !== undefined);
        return [`TP ${g.urutan}`, `${vs.length}/${roster.length}`, fmt(avg(vs)), fmt(vs.length ? Math.max(...vs) : null), fmt(vs.length ? Math.min(...vs) : null)];
      });
      return { kind: 'table', text: `Rekap nilai per TP (${subjectName}):`, title: subjectName, columns: ['TP', 'Terisi', 'Rata-rata', 'Tertinggi', 'Terendah'], rows: table };
    }
  }
}
