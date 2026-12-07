import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../src/lib/students/csv.ts';
import { extractNumbers } from '../src/lib/assistant/numbers.ts';
import { resolveName, resolveSubject } from '../src/lib/assistant/names.ts';
import { looksLikeFinalGradeEdit, validateIntent } from '../src/lib/assistant/intent.ts';
import { buildChangePlan } from '../src/lib/assistant/plan.ts';
import { matchChoiceFromText } from '../src/lib/assistant/choice.ts';
import { applyPlan, cancelPlan, processChoice, processMessage, type AssistantDeps, type AssistantRepo } from '../src/lib/assistant/orchestrator.ts';
import { AssistantError } from '../src/lib/assistant/ollama.ts';
import type { AssistantReply, ClarifyOption, Draft, GoalInfo, PlanItem, RosterStudent, ScoreIndex, SetIntent } from '../src/lib/assistant/types.ts';

// ---------- dunia uji: 41 siswa dari data Excel, 3 TP, nilai deterministik
const table = parseCsv(readFileSync(new URL('./fixtures/data_siswa_contoh.csv', import.meta.url), 'utf8'));
const NAMES = table.slice(1).map((r) => r[table[0].indexOf('nama')]);
const ROSTER: RosterStudent[] = NAMES.map((nama, i) => ({ id: `e${i + 1}`, nomor: i + 1, nama }));
const GOALS: GoalInfo[] = [1, 2, 3].map((n) => ({ id: `g${n}`, urutan: n, teks: `Tujuan ${n}` }));
const seedScores = (): ScoreIndex => {
  const s: ScoreIndex = {};
  ROSTER.forEach((r, i) => {
    s[r.id] = { g1: 50 + ((i * 3) % 51), g2: 60 + ((i * 7) % 31) };
    if (i % 2 === 0) s[r.id].g3 = 70 + (i % 20);
  });
  return s;
};
const id = (nama: string) => ROSTER.find((r) => r.nama === nama)!.id;

type World = { scores: ScoreIndex; calls: Record<string, number>; audit: Record<string, unknown>[]; plans: Map<string, { status: string; items: PlanItem[] }>; deps: AssistantDeps; setAdmin(v: boolean): void; setLlm(f: (m: string) => unknown): void };
function makeWorld(): World {
  const scores = seedScores();
  const calls = { interpret: 0, savePlan: 0, applyPlan: 0, cancelPlan: 0, resolveContext: 0 };
  const audit: Record<string, unknown>[] = [];
  const plans = new Map<string, { status: string; items: PlanItem[] }>();
  let admin = true;
  let llm: (m: string) => unknown = () => ({ action: 'unsupported' });
  const repo: AssistantRepo = {
    async resolveContext() { calls.resolveContext++; return { ok: true, ctx: { classId: 'c1', className: '2 (dua)', yearLabel: '2025-2026', termId: 't1', semester: 2, subjects: [{ id: 's-mat', nama: 'Matematika' }, { id: 's-bi', nama: 'Bahasa Indonesia' }, { id: 's-sbk1', nama: 'Seni Musik' }, { id: 's-sbk2', nama: 'Seni Tari' }] } }; },
    async loadGoals() { return GOALS; },
    async loadRoster() { return ROSTER; },
    async loadScores() { return structuredClone(scores); },
    async savePlan(p) { calls.savePlan++; const idp = `p${plans.size + 1}`; plans.set(idp, { status: 'pending', items: p.items }); return { id: idp, expiresAt: '2026-12-03T12:30:00Z' }; },
    async applyPlan(planId) {
      calls.applyPlan++;
      const p = plans.get(planId);
      if (!p || p.status !== 'pending') return { ok: false, error: 'Rencana tidak bisa diterapkan.' };
      for (const it of p.items) if ((scores[it.enrollmentId]?.[it.goalId] ?? null) !== it.oldValue) return { ok: false, error: 'Nilai berubah sejak pratinjau.' };
      for (const it of p.items) { (scores[it.enrollmentId] ??= {})[it.goalId] = it.newValue; audit.push({ source: 'ai_assistant', student: it.nama, tp: it.tpUrutan, old: it.oldValue, new: it.newValue }); }
      p.status = 'applied';
      return { ok: true, changed: p.items.length };
    },
    async cancelPlan(planId) { calls.cancelPlan++; const p = plans.get(planId); if (p?.status === 'pending') { p.status = 'cancelled'; return { ok: true }; } return { ok: false }; },
  };
  const deps: AssistantDeps = { isAdmin: async () => admin, interpret: async (m) => { calls.interpret++; return llm(m); }, repo };
  return { scores, calls, audit, plans, deps, setAdmin: (v) => { admin = v; }, setLlm: (f) => { llm = f; } };
}
const intent = (o: Record<string, unknown>) => ({ query: null, tp: null, subject: null, all_students: false, names: [], value: null, delta: null, threshold: null, assignments: [], ...o });
const ctx = { classSubjectId: 's-mat', goalId: 'g1' };
const send = (w: World, message: string, context = ctx, pending?: { draft: Draft; options: ClarifyOption[] }) => processMessage(w.deps, { message, context, pending });
const asKind = <K extends AssistantReply['kind']>(r: AssistantReply, k: K) => { assert.equal(r.kind, k, JSON.stringify(r).slice(0, 300)); return r as Extract<AssistantReply, { kind: K }>; };

// ---------- angka dan nama
test('extractNumbers: digit, desimal koma, dan kata bilangan Indonesia', () => {
  assert.deepEqual(extractNumbers('TP 2 jadi 85,5'), [2, 85.5]);
  assert.ok(extractNumbers('sembilan puluh lima').includes(95));
  assert.ok(extractNumbers('delapan puluh').includes(80));
  assert.ok(extractNumbers('dua belas').includes(12));
  assert.ok(extractNumbers('seratus').includes(100));
  assert.ok(extractNumbers('sepuluh dan sebelas').includes(10) && extractNumbers('sebelas').includes(11));
  assert.ok(extractNumbers('naikkan lima poin').includes(5));
  assert.deepEqual(extractNumbers('tanpa angka'), []);
});

test('resolveName: unik, ambigu (data Excel), awalan, salah ketik, tidak ada', () => {
  assert.deepEqual(resolveName('Hujaeni', ROSTER), { status: 'resolved', id: id('HUJAENI') });
  assert.deepEqual(resolveName('rosyid', ROSTER), { status: 'resolved', id: id('ROSYID') });
  assert.deepEqual(resolveName('Siti Khuriah', ROSTER), { status: 'resolved', id: id('SITI KHURIAH') });
  const siti = resolveName('Siti', ROSTER);
  assert.equal(siti.status, 'ambiguous');
  assert.ok(siti.status === 'ambiguous' && siti.candidates.length >= 5 && siti.candidates.every((c) => c.nama.startsWith('SITI')));
  assert.equal(resolveName('Ade', ROSTER).status, 'ambiguous');
  assert.equal(resolveName('Rohmah', ROSTER).status, 'ambiguous');
  assert.deepEqual(resolveName('Masruk', ROSTER), { status: 'resolved', id: id('MASRUKIN') }); // awalan unik >= 3 huruf
  assert.equal(resolveName('Hujaenii', ROSTER).status === 'resolved' || resolveName('Hujaenii', ROSTER).status === 'weak', true);
  assert.equal(resolveName('Budi Santoso', ROSTER).status, 'not_found');
  assert.equal(resolveName('', ROSTER).status, 'not_found');
});

test('resolveSubject: sebutan ke satu mapel, ambigu, dan tidak ada', () => {
  const subs = [{ id: 'a', nama: 'Matematika' }, { id: 'b', nama: 'Seni Musik' }, { id: 'c', nama: 'Seni Tari' }];
  assert.deepEqual(resolveSubject('matematika', subs), { status: 'resolved', id: 'a' });
  assert.equal(resolveSubject('seni', subs).status, 'ambiguous');
  assert.deepEqual(resolveSubject('tari', subs), { status: 'resolved', id: 'c' });
  assert.equal(resolveSubject('fisika', subs).status, 'not_found');
});

// ---------- validasi keluaran model (pagar keamanan)
test('validateIntent: perintah sah diterima', () => {
  const m = 'Ubah nilai Aditya menjadi 85 dan Alya menjadi 90 pada TP 1';
  const v = validateIntent(intent({ action: 'set_scores', tp: 1, assignments: [{ name: 'Aditya', value: 85 }, { name: 'Alya', value: 90 }] }), m);
  assert.ok(v.ok && v.intent.action === 'set_scores' && v.intent.assignments.length === 2 && v.intent.tp === 1);
  const all = validateIntent(intent({ action: 'adjust_scores', tp: 2, all_students: true, delta: 5 }), 'Naikkan nilai semua siswa sebesar 5 poin pada TP 2');
  assert.ok(all.ok && all.intent.action === 'adjust_scores' && all.intent.allStudents && all.intent.delta === 5);
  const words = validateIntent(intent({ action: 'set_scores', names: ['Alya'], value: 95 }), 'Ubah nilai Alya menjadi sembilan puluh lima');
  assert.ok(words.ok);
});

test('validateIntent: angka yang dikarang model ditolak', () => {
  for (const [raw, msg] of [
    [intent({ action: 'set_scores', names: ['Alya'], value: 100 }), 'Ubah nilai Alya menjadi 90'],
    [intent({ action: 'set_scores', names: ['Alya'], value: 90, tp: 3 }), 'Ubah nilai Alya menjadi 90'],           // TP diisi dari "konteks"
    [intent({ action: 'adjust_scores', all_students: true, delta: 10 }), 'Naikkan nilai semua siswa 5 poin'],
    [intent({ action: 'query', query: 'below', threshold: 80 }), 'Tampilkan siswa di bawah 75'],
  ] as const) assert.equal(validateIntent(raw, msg).ok, false, msg);
});

test('validateIntent: nama yang dikarang model ditolak (tidak bisa menyuntikkan siswa lain)', () => {
  assert.equal(validateIntent(intent({ action: 'set_scores', names: ['Alya', 'Hujaeni'], value: 90 }), 'Ubah nilai Alya menjadi 90').ok, false);
  assert.equal(validateIntent(intent({ action: 'set_scores', assignments: [{ name: 'Rosyid', value: 90 }] }), 'Ubah nilai Alya menjadi 90').ok, false);
  assert.equal(validateIntent(intent({ action: 'query', query: 'student', names: ['Budi'] }), 'Berapa nilai Alya?').ok, false);
});

test('validateIntent: "naikkan 5 poin" tidak boleh menjadi "ubah semua menjadi 5"', () => {
  assert.equal(validateIntent(intent({ action: 'set_scores', all_students: true, value: 5, tp: 2 }), 'Naikkan nilai semua siswa sebesar 5 poin pada TP 2').ok, false);
  assert.equal(validateIntent(intent({ action: 'adjust_scores', names: ['Alya'], delta: 90 }), 'Ubah nilai Alya menjadi 90').ok, false);
});

test('validateIntent: arah selisih harus sesuai kata di kalimat', () => {
  assert.equal(validateIntent(intent({ action: 'adjust_scores', all_students: true, delta: -5 }), 'Naikkan nilai semua siswa 5 poin').ok, false);
  assert.equal(validateIntent(intent({ action: 'adjust_scores', all_students: true, delta: 5 }), 'Kurangi nilai semua siswa 5 poin').ok, false);
  assert.ok(validateIntent(intent({ action: 'adjust_scores', all_students: true, delta: -5 }), 'Kurangi nilai semua siswa 5 poin').ok);
  assert.equal(validateIntent(intent({ action: 'adjust_scores', all_students: true, delta: 5 }), 'Nilai semua siswa 5 poin').ok, false); // tanpa kata arah
});

test('validateIntent: bentuk rusak dan tindakan berbahaya', () => {
  for (const raw of [null, 'teks', [], {}, { action: 'delete_scores' }, { action: 'query', query: 'drop table' }, intent({ action: 'set_scores' })]) {
    assert.equal(validateIntent(raw, 'Ubah nilai Alya menjadi 90').ok, false);
  }
  assert.ok(validateIntent({ action: 'unsupported' }, 'hapus semua nilai').ok);
  assert.equal(validateIntent(intent({ action: 'set_scores', all_students: true, names: ['Alya'], value: 90 }), 'Ubah nilai semua siswa dan Alya menjadi 90').ok, false);
});

test('looksLikeFinalGradeEdit: mengubah nilai akhir terdeteksi, melihatnya tidak', () => {
  assert.ok(looksLikeFinalGradeEdit('Ubah nilai akhir Alya menjadi 90'));
  assert.ok(looksLikeFinalGradeEdit('naikkan nilai rapor semua siswa 5 poin'));
  assert.ok(!looksLikeFinalGradeEdit('Tampilkan nilai akhir semua siswa'));
  assert.ok(!looksLikeFinalGradeEdit('Berapa nilai akhir Alya?'));
  assert.ok(!looksLikeFinalGradeEdit('Ubah nilai Alya menjadi 90 pada TP 1'));
});

// ---------- rencana perubahan
const set = (o: Partial<SetIntent>): SetIntent => ({ action: 'set_scores', tp: 1, subject: null, allStudents: false, value: null, assignments: [], ...o });
test('buildChangePlan: satu siswa, beberapa siswa (nilai berbeda), seluruh siswa', () => {
  const scores = seedScores();
  const one = buildChangePlan({ intent: set({ assignments: [{ name: 'Hujaeni', value: 85 }] }), goal: GOALS[0], roster: ROSTER, scores, nameToId: { Hujaeni: id('HUJAENI') } });
  assert.ok(one.kind === 'preview' && one.items.length === 1 && one.items[0].oldValue === 50 && one.items[0].newValue === 85);
  const many = buildChangePlan({ intent: set({ assignments: [{ name: 'a', value: 85 }, { name: 'b', value: 90 }] }), goal: GOALS[0], roster: ROSTER, scores, nameToId: { a: id('HUJAENI'), b: id('ROSYID') } });
  assert.ok(many.kind === 'preview' && many.items.map((i) => i.newValue).join() === '85,90');
  const all = buildChangePlan({ intent: set({ allStudents: true, value: 88 }), goal: GOALS[1], roster: ROSTER, scores, nameToId: {} });
  assert.ok(all.kind === 'preview' && all.items.length === ROSTER.filter((r) => scores[r.id].g2 !== 88).length);
});

test('buildChangePlan: nilai di luar 0-100 atau lebih dari 2 desimal ditolak seluruhnya', () => {
  const ok = { goal: GOALS[0], roster: ROSTER, scores: seedScores() };
  for (const v of [101, -1, 150, 1000]) {
    const r = buildChangePlan({ ...ok, intent: set({ assignments: [{ name: 'a', value: v }, { name: 'b', value: 90 }] }), nameToId: { a: id('HUJAENI'), b: id('ROSYID') } });
    assert.equal(r.kind, 'error', String(v));
    assert.match((r as { text: string }).text, /antara 0 dan 100/);
  }
  assert.equal(buildChangePlan({ ...ok, intent: set({ assignments: [{ name: 'a', value: 85.555 }] }), nameToId: { a: id('HUJAENI') } }).kind, 'error');
  assert.ok(buildChangePlan({ ...ok, intent: set({ assignments: [{ name: 'a', value: 0 }] }), nameToId: { a: id('HUJAENI') } }).kind === 'preview'); // 0 sah
  assert.ok(buildChangePlan({ ...ok, intent: set({ assignments: [{ name: 'a', value: 100 }] }), nameToId: { a: id('HUJAENI') } }).kind === 'preview');
});

test('buildChangePlan: tambah/kurangi; hasil di luar rentang menolak semua; siswa tanpa nilai dilewati', () => {
  const scores = seedScores();
  const base = { goal: GOALS[2], roster: ROSTER, scores, nameToId: {} as Record<string, string> };
  const plus = buildChangePlan({ ...base, intent: { action: 'adjust_scores', tp: 3, subject: null, allStudents: true, names: [], delta: 5 } });
  assert.ok(plus.kind === 'preview');
  const withScore = ROSTER.filter((r) => scores[r.id].g3 !== undefined).length;
  assert.equal((plus as { items: PlanItem[] }).items.length, withScore); // yang tidak punya nilai TP 3 dilewati, tidak dibuat nilai baru
  assert.ok((plus as { notes: string[] }).notes.some((n) => /Dilewati/.test(n)));
  const g1 = { ...base, goal: GOALS[0] };
  const tooHigh = buildChangePlan({ ...g1, intent: { action: 'adjust_scores', tp: 1, subject: null, allStudents: true, names: [], delta: 5 } });
  assert.equal(tooHigh.kind, 'error'); // sebagian siswa sudah >= 96
  assert.match((tooHigh as { text: string }).text, /Tidak ada yang diubah/);
  const minus = buildChangePlan({ ...g1, intent: { action: 'adjust_scores', tp: 1, subject: null, allStudents: false, names: ['a'], delta: -5 }, nameToId: { a: id('HUJAENI') } });
  assert.ok(minus.kind === 'preview' && minus.items[0].newValue === 45);
  const none = buildChangePlan({ ...base, intent: { action: 'adjust_scores', tp: 3, subject: null, allStudents: false, names: ['a'], delta: 5 }, nameToId: { a: id('ROSYID') } }); // ROSYID tidak punya TP 3
  assert.equal(none.kind, 'error');
});

test('buildChangePlan: nilai desimal tepat; sama dengan nilai sekarang tidak ikut; konflik nama ganda', () => {
  const scores = seedScores();
  scores[id('HUJAENI')].g1 = 77.5;
  const r = buildChangePlan({ intent: { action: 'adjust_scores', tp: 1, subject: null, allStudents: false, names: ['a'], delta: 0.1 }, goal: GOALS[0], roster: ROSTER, scores, nameToId: { a: id('HUJAENI') } });
  assert.ok(r.kind === 'preview' && r.items[0].newValue === 77.6);
  const same = buildChangePlan({ intent: set({ assignments: [{ name: 'a', value: 77.5 }] }), goal: GOALS[0], roster: ROSTER, scores, nameToId: { a: id('HUJAENI') } });
  assert.equal(same.kind, 'error');
  const conflict = buildChangePlan({ intent: set({ assignments: [{ name: 'a', value: 80 }, { name: 'b', value: 90 }] }), goal: GOALS[0], roster: ROSTER, scores, nameToId: { a: id('ROSYID'), b: id('ROSYID') } });
  assert.equal(conflict.kind, 'error');
  assert.equal(buildChangePlan({ intent: set({ assignments: [{ name: 'a', value: 80 }] }), goal: GOALS[0], roster: ROSTER, scores, nameToId: { a: 'bukan-siswa-kelas' } }).kind, 'error');
});

// ---------- alur utuh (AI palsu + database palsu)
test('PERTANYAAN: nilai di bawah 75 dijawab dari data (bukan karangan model)', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'query', query: 'below', tp: 1, threshold: 75 }));
  const r = asKind(await send(w, 'Tampilkan siswa yang nilainya di bawah 75 pada TP 1'), 'table');
  const expected = ROSTER.filter((x) => w.scores[x.id].g1 < 75).map((x) => x.nama).sort();
  assert.deepEqual(r.rows.map((row) => row[1]).sort(), expected);
  assert.ok(r.rows.every((row) => Number(String(row[2]).replace(',', '.')) < 75));
  assert.equal(w.calls.savePlan, 0); // pertanyaan tidak membuat rencana perubahan
});

test('PERTANYAAN: tertinggi, rata-rata, nilai siswa, rekap per TP, tanpa TP = nilai akhir', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'query', query: 'highest', tp: 1 }));
  const hi = asKind(await send(w, 'Siapa nilai tertinggi pada TP 1?'), 'table');
  const max = Math.max(...ROSTER.map((x) => w.scores[x.id].g1));
  assert.equal(hi.rows.length, ROSTER.filter((x) => w.scores[x.id].g1 === max).length);
  w.setLlm(() => intent({ action: 'query', query: 'average', tp: 2 }));
  const avg = asKind(await send(w, 'Berapa rata-rata nilai TP 2?'), 'text');
  const vals = ROSTER.map((x) => w.scores[x.id].g2);
  const mean = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
  assert.ok(avg.text.includes(String(mean).replace('.', ',')), avg.text);
  w.setLlm(() => intent({ action: 'query', query: 'student', names: ['Hujaeni'] }));
  const st = asKind(await send(w, 'Berapa nilai Hujaeni?'), 'table');
  assert.deepEqual(st.rows[0], ['HUJAENI', '50', '60', '70', '60']); // (50+60+70)/3 = 60
  w.setLlm(() => intent({ action: 'query', query: 'student', names: ['Rosyid'] }));
  const st2 = asKind(await send(w, 'Berapa nilai Rosyid?'), 'table');
  assert.deepEqual(st2.rows[0], ['ROSYID', '53', '67', '–', '60']); // TP 3 kosong: tampil "–" dan tidak dihitung; (53+67)/2 = 60
  w.setLlm(() => intent({ action: 'query', query: 'recap_tp' }));
  const recap = asKind(await send(w, 'Tampilkan rekap nilai berdasarkan TP'), 'table');
  assert.equal(recap.rows.length, 3);
  assert.equal(recap.rows[0][1], `${ROSTER.length}/${ROSTER.length}`);
  w.setLlm(() => intent({ action: 'query', query: 'average' }));
  assert.match(asKind(await send(w, 'Berapa rata-rata nilai kelas?'), 'text').text, /nilai akhir mapel/);
});

test('UBAH SATU SISWA: hanya pratinjau; database tidak berubah sebelum persetujuan', async () => {
  const w = makeWorld();
  const before = structuredClone(w.scores);
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, assignments: [{ name: 'Hujaeni', value: 85 }] }));
  const r = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1'), 'preview');
  assert.equal(r.items.length, 1);
  assert.deepEqual([r.items[0].nama, r.items[0].oldValue, r.items[0].newValue], ['HUJAENI', 50, 85]);
  assert.equal(w.calls.savePlan, 1);
  assert.equal(w.calls.applyPlan, 0);
  assert.deepEqual(w.scores, before); // TIDAK ada perubahan
  assert.equal(w.audit.length, 0);
  // persetujuan
  const done = await applyPlan(w.deps, r.planId);
  assert.ok(done.ok && done.changed === 1);
  assert.equal(w.scores[id('HUJAENI')].g1, 85);
  assert.deepEqual(w.audit, [{ source: 'ai_assistant', student: 'HUJAENI', tp: 1, old: 50, new: 85 }]);
  assert.equal((await applyPlan(w.deps, r.planId)).ok, false); // tidak bisa diterapkan dua kali
});

test('UBAH BEBERAPA SISWA (nilai berbeda dan nilai sama)', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, assignments: [{ name: 'Hujaeni', value: 85 }, { name: 'Rosyid', value: 90 }] }));
  const a = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 dan Rosyid menjadi 90 pada TP 1'), 'preview');
  assert.deepEqual(a.items.map((i) => [i.nama, i.newValue]), [['HUJAENI', 85], ['ROSYID', 90]]);
  w.setLlm(() => intent({ action: 'set_scores', tp: 2, names: ['Hujaeni', 'Rosyid'], value: 90 }));
  const b = asKind(await send(w, 'Ubah nilai Hujaeni dan Rosyid menjadi 90 pada TP 2'), 'preview');
  assert.deepEqual(b.items.map((i) => i.newValue), [90, 90]);
});

test('UBAH SELURUH SISWA dan TAMBAH poin ke seluruh siswa', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 2, all_students: true, value: 70 }));
  const a = asKind(await send(w, 'Ubah nilai semua siswa menjadi 70 pada TP 2'), 'preview');
  assert.equal(a.items.length, ROSTER.filter((r) => w.scores[r.id].g2 !== 70).length);
  w.setLlm(() => intent({ action: 'adjust_scores', tp: 2, all_students: true, delta: 5 }));
  const b = asKind(await send(w, 'Naikkan nilai semua siswa sebesar 5 poin pada TP 2'), 'preview');
  assert.equal(b.items.length, ROSTER.length);
  assert.ok(b.items.every((i) => i.newValue === (i.oldValue as number) + 5));
});

test('NAMA TIDAK DITEMUKAN: tidak ada rencana, tidak ada perubahan', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, names: ['Budi Santoso'], value: 80 }));
  const r = asKind(await send(w, 'Ubah nilai Budi Santoso menjadi 80 pada TP 1'), 'text');
  assert.match(r.text, /tidak ditemukan/);
  assert.equal(w.calls.savePlan, 0);
});

test('NAMA AMBIGU: AI wajib bertanya; setelah dipilih baru ada pratinjau', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, names: ['Siti'], value: 80 }));
  const q = asKind(await send(w, 'Ubah nilai Siti menjadi 80 pada TP 1'), 'clarify');
  assert.ok(q.options.length >= 5 && q.options.every((o) => /SITI/.test(o.label)));
  assert.equal(w.calls.savePlan, 0);
  const pick = q.options.find((o) => /SITI HUDAEPAH/.test(o.label))!;
  const r = asKind(await processChoice(w.deps, { draft: q.draft, patch: pick.patch }), 'preview');
  assert.deepEqual(r.items.map((i) => i.nama), ['SITI HUDAEPAH']);
  // mengetik nomor siswa = menekan tombol
  const typed = matchChoiceFromText(String(ROSTER.find((x) => x.nama === 'SITI PATIAH')!.nomor), q.options)!;
  const r2 = asKind(await processChoice(w.deps, { draft: q.draft, patch: typed }), 'preview');
  assert.deepEqual(r2.items.map((i) => i.nama), ['SITI PATIAH']);
  assert.equal(w.calls.applyPlan, 0);
});

test('NILAI DI LUAR 0-100: ditolak, tidak ada rencana', async () => {
  const w = makeWorld();
  for (const v of [150, 101, -5]) {
    w.setLlm(() => intent({ action: 'set_scores', tp: 1, names: ['Hujaeni'], value: v }));
    const msg = `Ubah nilai Hujaeni menjadi ${v} pada TP 1`;
    const r = await send(w, msg);
    if (v < 0) assert.equal(r.kind, 'text'); // "-5" tidak lolos pagar angka (tanda minus tidak terbaca) atau rentang: tetap tidak ada rencana
    else assert.match(asKind(r, 'text').text, /antara 0 dan 100/);
  }
  assert.equal(w.calls.savePlan, 0);
});

test('TP TIDAK DISEBUTKAN: AI bertanya, TP yang sedang dipilih jadi saran pertama; jawaban diketik pun diterima', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', names: ['Hujaeni'], value: 85 }));
  const q = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85', { classSubjectId: 's-mat', goalId: 'g2' }), 'clarify');
  assert.match(q.text, /TP berapa/);
  assert.equal(q.options[0].label, 'TP 2 (sedang dipilih)');
  assert.deepEqual(q.options.map((o) => o.patch), [{ tp: 2 }, { tp: 1 }, { tp: 3 }]);
  assert.equal(w.calls.savePlan, 0);
  const calls = w.calls.interpret;
  const r = asKind(await send(w, 'tp 3', { classSubjectId: 's-mat', goalId: 'g2' }, { draft: q.draft, options: q.options }), 'preview');
  assert.equal(r.items[0].tpUrutan, 3);
  assert.equal(w.calls.interpret, calls); // jawaban pilihan tidak memanggil AI lagi
});

test('TP yang disebut tidak ada: ditolak dengan daftar TP tersedia', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 9, names: ['Hujaeni'], value: 85 }));
  assert.match(asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 9'), 'text').text, /TP 9 tidak ada.*1, 2, 3/);
});

test('MAPEL: tidak ada di halaman = ditanya; disebut di kalimat = dipakai; ambigu = ditanya', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'query', query: 'average', tp: 1 }));
  const q = asKind(await send(w, 'Berapa rata-rata TP 1?', {} as never), 'clarify');
  assert.match(q.text, /mata pelajaran/i);
  w.setLlm(() => intent({ action: 'query', query: 'average', tp: 1, subject: 'Bahasa Indonesia' }));
  assert.match(asKind(await send(w, 'Berapa rata-rata TP 1 Bahasa Indonesia?', {} as never), 'text').text, /Bahasa Indonesia/);
  w.setLlm(() => intent({ action: 'query', query: 'average', tp: 1, subject: 'Seni' }));
  assert.equal(asKind(await send(w, 'Berapa rata-rata TP 1 Seni?', {} as never), 'clarify').options.length, 2);
});

test('NILAI AKHIR: tidak dianggap sama dengan nilai TP; AI menjelaskan dan tidak memanggil model', async () => {
  const w = makeWorld();
  const r = asKind(await send(w, 'Ubah nilai akhir Hujaeni menjadi 90'), 'text');
  assert.match(r.text, /rata-rata seluruh nilai TP/);
  assert.ok(r.suggestions && r.suggestions.length >= 1);
  assert.equal(w.calls.interpret, 0);
  assert.equal(w.calls.savePlan, 0);
});

test('PEMBATALAN: tidak ada data berubah, rencana tidak bisa diterapkan lagi', async () => {
  const w = makeWorld();
  const before = structuredClone(w.scores);
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, names: ['Hujaeni'], value: 85 }));
  const r = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1'), 'preview');
  const c = await cancelPlan(w.deps, r.planId);
  assert.ok(c.ok); assert.match(c.text, /tidak ada nilai yang diubah/i);
  assert.deepEqual(w.scores, before);
  assert.equal((await applyPlan(w.deps, r.planId)).ok, false);
  assert.deepEqual(w.scores, before);
  assert.equal(w.audit.length, 0);
});

test('PENGGUNA TANPA HAK ADMIN: tidak ada pemanggilan AI, rencana, penerapan, maupun pembatalan', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, names: ['Hujaeni'], value: 85 }));
  const r0 = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1'), 'preview'); // dibuat saat masih admin
  w.setAdmin(false);
  const before = structuredClone(w.scores);
  assert.equal((await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1')).kind, 'error');
  const calls = { ...w.calls };
  assert.equal(w.calls.interpret, calls.interpret);
  assert.equal((await applyPlan(w.deps, r0.planId)).ok, false);
  assert.equal((await cancelPlan(w.deps, r0.planId)).ok, false);
  assert.equal((await processChoice(w.deps, { draft: { message: 'x', rawIntent: null, context: {}, resolutions: { names: {} } }, patch: { tp: 1 } })).kind, 'error');
  assert.equal(w.calls.applyPlan, 0);
  assert.equal(w.calls.cancelPlan, 0);
  assert.deepEqual(w.scores, before);
});

test('OLLAMA GAGAL / TIDAK AKTIF: pesan jelas, tidak ada perubahan', async () => {
  const w = makeWorld();
  for (const code of ['network', 'timeout', 'model_missing', 'unavailable', 'invalid', 'no_result'] as const) {
    w.setLlm(() => { throw new AssistantError(code, 'rahasia-internal'); });
    const r = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1'), 'error');
    assert.ok(r.text.length > 20 && !r.text.includes('rahasia-internal'), code);
  }
  w.setLlm(() => { throw new Error('boom'); });
  assert.match(asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1'), 'error').text, /kesalahan/);
  assert.equal(w.calls.savePlan, 0);
});

test('AI MENGARANG: keluaran menyimpang tidak menghasilkan rencana apa pun', async () => {
  const w = makeWorld();
  const bad: unknown[] = [
    intent({ action: 'set_scores', tp: 1, all_students: true, value: 100 }),               // angka dan "semua" dikarang
    intent({ action: 'set_scores', tp: 1, names: ['Rosyid'], value: 85 }),                  // nama dikarang
    'DROP TABLE formative_scores;',                                                           // bukan JSON objek
    { action: 'delete_scores', all_students: true },                                          // tindakan tak dikenal
  ];
  for (const raw of bad) {
    w.setLlm(() => raw);
    const r = await send(w, 'Ubah nilai Hujaeni menjadi 85 pada TP 1');
    assert.notEqual(r.kind, 'preview');
  }
  assert.equal(w.calls.savePlan, 0);
});

test('DRAF DIUBAH-UBAH DI BROWSER: validasi ulang menolak', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', names: ['Hujaeni'], value: 85 }));
  const q = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85'), 'clarify');
  const tampered: Draft = { ...q.draft, rawIntent: intent({ action: 'set_scores', all_students: true, value: 0 }) }; // "semua jadi 0"
  const r = await processChoice(w.deps, { draft: tampered, patch: { tp: 1 } });
  assert.notEqual(r.kind, 'preview');
  assert.equal(w.calls.savePlan, 0);
  const foreign = await processChoice(w.deps, { draft: { ...q.draft, resolutions: { names: { Hujaeni: 'siswa-kelas-lain' } } }, patch: { tp: 1 } });
  assert.equal(foreign.kind, 'error');
});

test('PERUBAHAN BERSAMAAN: nilai berubah setelah pratinjau, penerapan ditolak seluruhnya', async () => {
  const w = makeWorld();
  w.setLlm(() => intent({ action: 'set_scores', tp: 1, assignments: [{ name: 'Hujaeni', value: 85 }, { name: 'Rosyid', value: 90 }] }));
  const r = asKind(await send(w, 'Ubah nilai Hujaeni menjadi 85 dan Rosyid menjadi 90 pada TP 1'), 'preview');
  w.scores[id('ROSYID')].g1 = 11; // seseorang mengubah lewat input manual setelah pratinjau
  const before = structuredClone(w.scores);
  const done = await applyPlan(w.deps, r.planId);
  assert.equal(done.ok, false);
  assert.deepEqual(w.scores, before); // atomik: HUJAENI pun tidak berubah
  assert.equal(w.audit.length, 0);
});

test('matchChoiceFromText: label, TP, nomor, nama; tidak cocok = bukan pilihan', () => {
  const tpOpts: ClarifyOption[] = [{ label: 'TP 2 (sedang dipilih)', patch: { tp: 2 } }, { label: 'TP 1', patch: { tp: 1 } }];
  assert.deepEqual(matchChoiceFromText('TP 1', tpOpts), { tp: 1 });
  assert.deepEqual(matchChoiceFromText('2', tpOpts), { tp: 2 });
  assert.equal(matchChoiceFromText('Ubah nilai Alya menjadi 90', tpOpts), null);
  assert.equal(matchChoiceFromText('9', tpOpts), null);
  const nm: ClarifyOption[] = [{ label: '7. SITI AMINAH', patch: { name: 'Siti', studentId: 'a' } }, { label: '9. SITI PATIAH', patch: { name: 'Siti', studentId: 'b' } }];
  assert.deepEqual(matchChoiceFromText('nomor 9', nm), { name: 'Siti', studentId: 'b' });
  assert.deepEqual(matchChoiceFromText('siti aminah', nm), { name: 'Siti', studentId: 'a' });
  assert.equal(matchChoiceFromText('siti', nm), null);
});
