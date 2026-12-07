// Alur AI Assistant. Semua ketergantungan (AI, database, hak admin) disuntikkan sehingga seluruh alur
// dapat diuji tanpa Ollama dan tanpa Supabase. AI hanya menafsirkan kalimat; semuanya selebihnya
// (mencari siswa, memilih TP, memeriksa nilai, menyusun pratinjau, menyimpan) dikerjakan kode di sini.
import { matchChoiceFromText } from './choice.ts';
import { looksLikeFinalGradeEdit, validateIntent } from './intent.ts';
import { resolveName, resolveSubject } from './names.ts';
import { assistantUserMessage } from './ollama.ts';
import { buildChangePlan } from './plan.ts';
import { answerQuery } from './query.ts';
import type {
  AssistantReply, ChoicePatch, ClarifyOption, ContextIds, Draft, GoalInfo, PlanItem, ResolvedContext, RosterStudent, ScoreIndex,
} from './types.ts';

export const MAX_MESSAGE = 500;

export interface AssistantRepo {
  resolveContext(ids: ContextIds): Promise<{ ok: true; ctx: ResolvedContext } | { ok: false; error: string }>;
  loadGoals(classSubjectId: string, termId: string): Promise<GoalInfo[]>;
  loadRoster(classId: string): Promise<RosterStudent[]>;
  loadScores(enrollmentIds: string[], goalIds: string[]): Promise<ScoreIndex>;
  savePlan(p: { classId: string; termId: string; classSubjectId: string; kind: 'set_scores' | 'adjust_scores'; command: string; summary: string; items: PlanItem[] }): Promise<{ id: string; expiresAt: string }>;
  /** Menerapkan rencana secara atomik di database (validasi ulang di sana) lalu menyegarkan hasil nilai. */
  applyPlan(planId: string): Promise<{ ok: true; changed: number } | { ok: false; error: string }>;
  cancelPlan(planId: string): Promise<{ ok: boolean }>;
}
export interface AssistantDeps {
  isAdmin(): Promise<boolean>;
  /** Menafsirkan kalimat menjadi JSON mentah (AI). Boleh melempar AssistantError. */
  interpret(message: string): Promise<unknown>;
  repo: AssistantRepo;
}

const text = (t: string, suggestions?: string[]): AssistantReply => ({ kind: 'text', text: t, suggestions });
const error = (t: string): AssistantReply => ({ kind: 'error', text: t });

const EXAMPLES = [
  'Ubah nilai Aditya menjadi 85 pada TP 1',
  'Tampilkan siswa yang nilainya di bawah 75',
  'Berapa rata-rata nilai kelas?',
  'Naikkan nilai semua siswa sebesar 5 poin pada TP 2',
];
export const FINAL_GRADE_EXPLANATION =
  'Nilai akhir mata pelajaran tidak bisa diubah langsung. Nilai akhir dihitung otomatis oleh aplikasi dari rata-rata seluruh nilai TP (dibulatkan), jadi satu-satunya cara mengubahnya adalah mengubah nilai TP. Apakah Anda ingin mengubah nilai TP tertentu, atau hanya melihat nilai akhir?';

export async function processMessage(
  deps: AssistantDeps,
  input: { message: string; context: ContextIds; pending?: { draft: Draft; options: ClarifyOption[] } | null },
): Promise<AssistantReply> {
  const message = input.message.replace(/\s+/g, ' ').trim();
  if (message === '') return text('Ketik perintah atau pertanyaan Anda.');
  if (message.length > MAX_MESSAGE) return text(`Pesan terlalu panjang (maksimal ${MAX_MESSAGE} karakter).`);
  if (!(await deps.isAdmin())) return error('Fitur ini hanya untuk admin.');

  if (input.pending) { // mengetik "TP 3" saat ditanya TP = menekan tombolnya
    const patch = matchChoiceFromText(message, input.pending.options);
    if (patch) return processChoice(deps, { draft: input.pending.draft, patch });
  }
  if (looksLikeFinalGradeEdit(message)) {
    return text(FINAL_GRADE_EXPLANATION, ['Tampilkan nilai akhir semua siswa', 'Rekap nilai berdasarkan TP']);
  }

  let raw: unknown;
  try { raw = await deps.interpret(message); } catch (e) { return error(assistantUserMessage(e)); }
  const v = validateIntent(raw, message);
  if (!v.ok) return text('Saya belum bisa memahami perintah itu dengan pasti, jadi tidak ada yang diubah. Coba tulis lebih lengkap, misalnya:', EXAMPLES);
  if (v.intent.action === 'unsupported') {
    return text('Saya hanya bisa menjawab pertanyaan tentang nilai dan mengubah nilai TP (dengan pratinjau dan persetujuan Anda). Menghapus nilai, menambah siswa, atau mengubah nilai akhir belum didukung. Contoh:', EXAMPLES);
  }
  return continueDraft(deps, { message, rawIntent: raw, context: input.context, resolutions: { names: {} } });
}

export async function processChoice(deps: AssistantDeps, input: { draft: Draft; patch: ChoicePatch }): Promise<AssistantReply> {
  if (!(await deps.isAdmin())) return error('Fitur ini hanya untuk admin.');
  const r = { names: { ...input.draft.resolutions.names }, tp: input.draft.resolutions.tp, subjectId: input.draft.resolutions.subjectId };
  const p = input.patch;
  if ('tp' in p) r.tp = p.tp;
  else if ('subjectId' in p) r.subjectId = p.subjectId;
  else r.names[p.name] = p.studentId;
  return continueDraft(deps, { ...input.draft, resolutions: r });
}

async function continueDraft(deps: AssistantDeps, draft: Draft): Promise<AssistantReply> {
  // Draf melewati browser, jadi keluaran model divalidasi ulang terhadap kalimat aslinya.
  const v = validateIntent(draft.rawIntent, draft.message);
  if (!v.ok || v.intent.action === 'unsupported') return text('Permintaan ini tidak valid lagi. Silakan ketik ulang perintahnya.', EXAMPLES);
  const intent = v.intent;

  const c = await deps.repo.resolveContext(draft.context);
  if (!c.ok) return error(c.error);
  const ctx = c.ctx;
  const ask = (q: string, options: ClarifyOption[]): AssistantReply => ({ kind: 'clarify', text: q, options, draft });

  // ---- mata pelajaran
  let subjectId = draft.resolutions.subjectId ?? null;
  if (!subjectId && intent.subject) {
    const s = resolveSubject(intent.subject, ctx.subjects);
    if (s.status === 'resolved') subjectId = s.id;
    else if (s.status === 'ambiguous') return ask(`Mata pelajaran "${intent.subject}" cocok dengan beberapa pilihan. Yang mana?`, s.candidates.map((x) => ({ label: x.nama, patch: { subjectId: x.id } })));
    else return text(`Mata pelajaran "${intent.subject}" tidak ditemukan di kelas ini. Mapel aktif: ${ctx.subjects.map((x) => x.nama).join(', ') || '(belum ada)'}.`);
  }
  if (!subjectId) subjectId = draft.context.classSubjectId ?? null;
  if (!subjectId) {
    if (ctx.subjects.length === 0) return text('Belum ada mata pelajaran aktif di kelas ini.');
    return ask('Untuk mata pelajaran yang mana?', ctx.subjects.slice(0, 12).map((x) => ({ label: x.nama, patch: { subjectId: x.id } })));
  }
  const subject = ctx.subjects.find((x) => x.id === subjectId);
  if (!subject) return error('Mata pelajaran tidak valid untuk kelas ini.');

  const goals = await deps.repo.loadGoals(subject.id, ctx.termId);
  const isWrite = intent.action !== 'query';

  // ---- TP (perubahan wajib menyebut TP; bila tidak, tanya, dengan TP yang sedang dipilih di halaman sebagai saran pertama)
  const tpNum = draft.resolutions.tp ?? intent.tp ?? null;
  if (goals.length === 0 && (isWrite || tpNum !== null)) return text(`Belum ada Tujuan Pembelajaran untuk ${subject.nama} di semester ini.`);
  if (isWrite && tpNum === null) {
    const selected = draft.context.goalId ? goals.find((g) => g.id === draft.context.goalId) : undefined;
    const ordered = selected ? [selected, ...goals.filter((g) => g.id !== selected.id)] : goals;
    return ask('Pada TP berapa nilai itu diubah?', ordered.slice(0, 20).map((g) => ({
      label: `TP ${g.urutan}${g.id === selected?.id ? ' (sedang dipilih)' : ''}`, patch: { tp: g.urutan },
    })));
  }
  let goal: GoalInfo | null = null;
  if (tpNum !== null) {
    goal = goals.find((g) => g.urutan === tpNum) ?? null;
    if (!goal) return text(`TP ${tpNum} tidak ada di ${subject.nama}. TP yang tersedia: ${goals.map((g) => g.urutan).join(', ')}.`);
  }

  // ---- siswa
  const roster = await deps.repo.loadRoster(ctx.classId);
  const queried = intent.action === 'set_scores' ? intent.assignments.map((a) => a.name) : intent.names;
  const nameToId: Record<string, string> = {};
  for (const name of new Set(queried)) {
    const forced = draft.resolutions.names[name];
    if (forced) {
      if (!roster.some((r) => r.id === forced)) return error('Siswa yang dipilih tidak terdaftar di kelas aktif.');
      nameToId[name] = forced;
      continue;
    }
    const r = resolveName(name, roster);
    if (r.status === 'resolved') { nameToId[name] = r.id; continue; }
    const opts = (cs: RosterStudent[]): ClarifyOption[] => cs.map((s) => ({ label: `${s.nomor}. ${s.nama}`, patch: { name, studentId: s.id } }));
    if (r.status === 'ambiguous') return ask(`Ada beberapa siswa yang cocok dengan "${name}". Yang mana?`, opts(r.candidates));
    if (r.status === 'weak') return ask(`Nama "${name}" tidak persis ada. Maksud Anda salah satu dari ini?`, opts(r.candidates));
    return text(`Siswa "${name}" tidak ditemukan di kelas ${ctx.className}. Periksa ejaan nama. Tidak ada yang diubah.`);
  }

  const scores = await deps.repo.loadScores(roster.map((r) => r.id), goals.map((g) => g.id));

  if (intent.action === 'query') {
    return answerQuery({ intent, subjectName: subject.nama, goals, tp: goal, roster, scores, studentIds: Object.values(nameToId) });
  }

  const plan = buildChangePlan({ intent, goal: goal as GoalInfo, roster, scores, nameToId });
  if (plan.kind === 'error') return text(plan.text);
  const summary = `Ubah nilai TP ${(goal as GoalInfo).urutan} ${subject.nama} (Kelas ${ctx.className}, Semester ${ctx.semester}) untuk ${plan.items.length} siswa`;
  const saved = await deps.repo.savePlan({
    classId: ctx.classId, termId: ctx.termId, classSubjectId: subject.id,
    kind: intent.action, command: draft.message, summary, items: plan.items,
  });
  return {
    kind: 'preview', text: 'Berikut pratinjau perubahan. Belum ada nilai yang diubah sampai Anda menekan “Terapkan Perubahan”.',
    planId: saved.id, summary, items: plan.items, notes: plan.notes, expiresAt: saved.expiresAt,
  };
}

/** Menerapkan rencana yang sudah dipratinjau. Hak admin diperiksa lebih dulu; validasi ulang yang menentukan ada di database. */
export async function applyPlan(deps: AssistantDeps, planId: string): Promise<{ ok: boolean; text: string; changed?: number }> {
  if (!(await deps.isAdmin())) return { ok: false, text: 'Hanya admin yang boleh menerapkan perubahan nilai.' };
  const r = await deps.repo.applyPlan(planId);
  return r.ok ? { ok: true, changed: r.changed, text: `Berhasil: ${r.changed} nilai telah diubah dan dicatat di riwayat audit.` } : { ok: false, text: `Perubahan gagal diterapkan dan tidak ada nilai yang berubah. ${r.error}` };
}

export async function cancelPlan(deps: AssistantDeps, planId: string): Promise<{ ok: boolean; text: string }> {
  if (!(await deps.isAdmin())) return { ok: false, text: 'Hanya admin yang boleh membatalkan perubahan.' };
  const r = await deps.repo.cancelPlan(planId);
  return r.ok ? { ok: true, text: 'Perubahan dibatalkan. Tidak ada nilai yang diubah.' } : { ok: false, text: 'Rencana tidak dapat dibatalkan (mungkin sudah diterapkan atau kedaluwarsa).' };
}
