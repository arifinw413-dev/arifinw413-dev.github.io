import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AiError,
  aiUserMessage,
  buildOllamaChatRequest,
  callOllamaJson,
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_OLLAMA_MODEL,
  extractAiJson,
  readOllamaEnv,
} from '../src/lib/ai/ollama.ts';
import {
  enforceIntentGuardrails,
  parseAiIntent,
} from '../src/lib/ai/schema.ts';
import { resolveStudentName } from '../src/lib/ai/students.ts';
import { executeAiIntent, type AiResolvedContext } from '../src/lib/ai/engine.ts';
import {
  executeProposalConfirmation,
  signFallbackProposal,
  verifyFallbackProposal,
  type AuditEntryInput,
  type StoredProposal,
} from '../src/lib/ai/server/proposal.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const IDS = {
  classId: '11111111-1111-4111-8111-111111111111',
  termId: '22222222-2222-4222-8222-222222222222',
  subjectId: '33333333-3333-4333-8333-333333333333',
  tp1Id: '44444444-4444-4444-8444-444444444401',
  tp2Id: '44444444-4444-4444-8444-444444444402',
  aditya: '55555555-5555-4555-8555-555555555501',
  alya: '55555555-5555-4555-8555-555555555502',
  bima: '55555555-5555-4555-8555-555555555503',
  sitiK: '55555555-5555-4555-8555-555555555504',
  sitiH: '55555555-5555-4555-8555-555555555505',
  proposalId: '66666666-6666-4666-8666-666666666666',
  userId: '77777777-7777-4777-8777-777777777777',
};

function makeContext(): AiResolvedContext {
  return {
    pathname: '/nilai',
    classId: IDS.classId,
    classLabel: '2 (dua)',
    academicYearLabel: '2025-2026',
    termId: IDS.termId,
    semester: 2,
    classSubjectId: IDS.subjectId,
    subjectName: 'Matematika',
    activeGoal: { id: IDS.tp1Id, urutan: 1, teks: 'Mengukur panjang dan berat benda' },
    goals: [
      { id: IDS.tp1Id, urutan: 1, teks: 'Mengukur panjang dan berat benda' },
      { id: IDS.tp2Id, urutan: 2, teks: 'Mengenal bangun ruang' },
    ],
    subjects: [{ id: IDS.subjectId, namaTampil: 'Matematika' }],
    roster: [
      { enrollmentId: IDS.aditya, nomorUrut: 1, nama: 'Aditya Pratama' },
      { enrollmentId: IDS.alya, nomorUrut: 2, nama: 'Alya Putri Ramadhani' },
      { enrollmentId: IDS.bima, nomorUrut: 3, nama: 'Bima Sakti' },
      { enrollmentId: IDS.sitiK, nomorUrut: 4, nama: 'Siti Khuriah' },
      { enrollmentId: IDS.sitiH, nomorUrut: 5, nama: 'Siti Hudaepah' },
    ],
    scores: {
      [IDS.aditya]: { [IDS.tp1Id]: 50, [IDS.tp2Id]: 70 }, // akhir = 60
      [IDS.alya]: { [IDS.tp1Id]: 50, [IDS.tp2Id]: 90 },   // akhir = 70
      [IDS.bima]: { [IDS.tp1Id]: 85, [IDS.tp2Id]: 95 },   // akhir = 90
      [IDS.sitiK]: { [IDS.tp1Id]: 70, [IDS.tp2Id]: 80 },  // akhir = 75
      [IDS.sitiH]: { [IDS.tp1Id]: 95, [IDS.tp2Id]: 96 },  // akhir = 96 (95.5 -> 96)
    },
  };
}

// 1. AI menjawab pertanyaan nilai (tanpa mengarang data)
test('AI menjawab pertanyaan nilai: di bawah 75, rata-rata mapel, tertinggi, siswa tertentu, rekap TP', () => {
  const ctx = makeContext();

  const below = executeAiIntent(
    ctx,
    parseAiIntent({ type: 'query', queryKind: 'below', threshold: 75, tpNumber: null, useActiveTp: false }),
    'Tampilkan siswa yang nilainya di bawah 75.',
  );
  assert.equal(below.kind, 'answer');
  assert.equal(below.table?.rows.length, 3); // Aditya 50, Alya 50, Siti Khuriah 70 pada TP 1 aktif

  const avg = executeAiIntent(
    ctx,
    enforceIntentGuardrails(
      'Tampilkan rata-rata nilai seluruh siswa pada mata pelajaran yang sedang dipilih.',
      parseAiIntent({ type: 'query', queryKind: 'average', tpNumber: 1, useActiveTp: true }),
    ),
    'Tampilkan rata-rata nilai seluruh siswa pada mata pelajaran yang sedang dipilih.',
  );
  assert.equal(avg.kind, 'answer');
  // Nilai akhir: 60, 70, 90, 75, 96 => sum = 391, avg = 78.2
  assert.match(avg.reply, /78,2/);

  const highest = executeAiIntent(
    ctx,
    parseAiIntent({ type: 'query', queryKind: 'highest', scope: 'subject_final' }),
    'Siapa siswa dengan nilai tertinggi?',
  );
  assert.equal(highest.kind, 'answer');
  assert.match(highest.reply, /Siti Hudaepah/);
  assert.match(highest.reply, /96/);

  const oneStudent = executeAiIntent(
    ctx,
    parseAiIntent({ type: 'query', queryKind: 'student_score', studentNames: ['Aditya'] }),
    'Berapa nilai Aditya?',
  );
  assert.equal(oneStudent.kind, 'answer');
  assert.deepEqual(oneStudent.table?.rows[0], ['Aditya Pratama', '50', '70', '60']);

  const recap = executeAiIntent(
    ctx,
    parseAiIntent({ type: 'query', queryKind: 'tp_recap' }),
    'Tampilkan rekap nilai berdasarkan TP.',
  );
  assert.equal(recap.kind, 'answer');
  assert.equal(recap.table?.rows.length, 2);
  assert.deepEqual(recap.table?.rows[0], ['TP 1', '5/5', '70', '95', '50']);
});

// 2. Mengubah nilai satu siswa -> menghasilkan pratinjau (belum langsung simpan)
test('Mengubah nilai satu siswa menghasilkan pratinjau nilai lama dan baru', () => {
  const ctx = makeContext();
  const cmd = 'Ubah nilai Aditya Pratama menjadi 85 pada TP 1.';
  const intent = enforceIntentGuardrails(
    cmd,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [{ studentName: 'Aditya Pratama', value: 85 }],
      tpNumber: 1,
      targetField: 'tp',
    }),
  );
  const res = executeAiIntent(ctx, intent, cmd);
  assert.equal(res.kind, 'proposal');
  assert.equal(res.proposal.tpUrutan, 1);
  assert.deepEqual(
    res.proposal.items.map((i) => [i.studentName, i.oldScore, i.newScore]),
    [['Aditya Pratama', 50, 85]],
  );
});

// 3. Mengubah nilai beberapa siswa
test('Mengubah nilai beberapa siswa sekaligus menghasilkan pratinjau untuk masing-masing siswa', () => {
  const ctx = makeContext();
  const cmd = 'Ubah nilai Aditya menjadi 85 dan Alya menjadi 90 pada TP 1.';
  const intent = enforceIntentGuardrails(
    cmd,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [
        { studentName: 'Aditya', value: 85 },
        { studentName: 'Alya', value: 90 },
      ],
      tpNumber: 1,
      targetField: 'tp',
    }),
  );
  const res = executeAiIntent(ctx, intent, cmd);
  assert.equal(res.kind, 'proposal');
  assert.deepEqual(
    res.proposal.items.map((i) => [i.studentName, i.oldScore, i.newScore]),
    [
      ['Aditya Pratama', 50, 85],
      ['Alya Putri Ramadhani', 50, 90],
    ],
  );
});

// 4. Mengubah nilai seluruh siswa (termasuk tambah/kurangi poin)
test('Mengubah nilai seluruh siswa dengan penambahan poin dan melewati siswa tanpa nilai', () => {
  const ctx = makeContext();
  // Kosongkan TP 2 untuk Siti Hudaepah agar diuji juga kasus siswa belum bernilai
  delete ctx.scores[IDS.sitiH][IDS.tp2Id];

  const cmd = 'Naikkan nilai semua siswa sebesar 5 poin pada TP 2.';
  const intent = enforceIntentGuardrails(
    cmd,
    parseAiIntent({
      type: 'update',
      targetScope: 'all_students',
      operation: 'add',
      value: 5,
      tpNumber: 2,
      targetField: 'tp',
    }),
  );
  const res = executeAiIntent(ctx, intent, cmd);
  assert.equal(res.kind, 'proposal');
  assert.deepEqual(
    res.proposal.items.map((i) => [i.studentName, i.oldScore, i.newScore]),
    [
      ['Aditya Pratama', 70, 75],
      ['Alya Putri Ramadhani', 90, 95],
      ['Bima Sakti', 95, 100],
      ['Siti Khuriah', 80, 85],
    ],
  );
  assert.equal(res.proposal.skippedNotes.length, 1);
  assert.match(res.proposal.skippedNotes[0], /Siti Hudaepah/);
});

// 5. Nama siswa tidak ditemukan
test('Nama siswa tidak ditemukan ditolak dan tidak membuat siswa baru', () => {
  const ctx = makeContext();
  const cmd = 'Ubah nilai Zorro menjadi 85 pada TP 1.';
  const intent = enforceIntentGuardrails(
    cmd,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [{ studentName: 'Zorro', value: 85 }],
      tpNumber: 1,
    }),
  );
  const res = executeAiIntent(ctx, intent, cmd);
  assert.equal(res.kind, 'error');
  assert.match(res.reply, /tidak ditemukan/i);
  assert.match(res.reply, /Tidak ada data siswa baru/i);
});

// 6. Nama siswa ambigu
test('Nama siswa mirip atau ganda meminta klarifikasi pemilihan siswa', () => {
  const ctx = makeContext();
  assert.equal(resolveStudentName('Siti', ctx.roster).kind, 'ambiguous');

  const cmd = 'Ubah nilai Siti menjadi 85 pada TP 1.';
  const intent = enforceIntentGuardrails(
    cmd,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [{ studentName: 'Siti', value: 85 }],
      tpNumber: 1,
    }),
  );
  const res = executeAiIntent(ctx, intent, cmd);
  assert.equal(res.kind, 'clarify');
  assert.equal(res.choices?.length, 2);
  assert.match(res.reply, /Siti Khuriah/);
  assert.match(res.reply, /Siti Hudaepah/);
});

// 7. Nilai di luar rentang 0-100
test('Nilai di luar rentang 0-100 (langsung maupun hasil penjumlahan) ditolak ketat', () => {
  const ctx = makeContext();

  const over = executeAiIntent(
    ctx,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [{ studentName: 'Aditya', value: 105 }],
      tpNumber: 1,
    }),
    'Ubah nilai Aditya menjadi 105 pada TP 1.',
  );
  assert.equal(over.kind, 'error');
  assert.match(over.reply, /0–100/);

  const negative = executeAiIntent(
    ctx,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [{ studentName: 'Aditya', value: -5 }],
      tpNumber: 1,
    }),
    'Ubah nilai Aditya menjadi -5 pada TP 1.',
  );
  assert.equal(negative.kind, 'error');
  assert.match(negative.reply, /0–100/);

  const overflowAdd = executeAiIntent(
    ctx,
    parseAiIntent({
      type: 'update',
      targetScope: 'all_students',
      operation: 'add',
      value: 10,
      tpNumber: 2,
    }),
    'Naikkan nilai semua siswa 10 poin pada TP 2.',
  );
  assert.equal(overflowAdd.kind, 'error');
  assert.match(overflowAdd.reply, /di luar rentang 0–100/);
});

// 8. TP tidak disebutkan (termasuk ketika model sempat menebak tpNumber atau final_score dari konteks)
test('TP tidak disebutkan memaksa asisten bertanya TP terlebih dahulu', () => {
  const ctx = makeContext();
  const cmd = 'Ubah nilai Alya dan Bima menjadi 90.';
  // Simulasikan model 4B yang keliru mengisi tpNumber: 1 atau targetField: 'final_score' meski pengguna tidak menyebut TP / nilai akhir
  const rawFromModel = parseAiIntent({
    type: 'update',
    targetScope: 'students',
    operation: 'set',
    targets: [
      { studentName: 'Alya', value: 90 },
      { studentName: 'Bima', value: 90 },
    ],
    tpNumber: 1,
    targetField: 'final_score',
  });
  const guarded = enforceIntentGuardrails(cmd, rawFromModel);
  const res = executeAiIntent(ctx, guarded, cmd);
  assert.equal(res.kind, 'clarify');
  assert.match(res.reply, /TP/i);
  assert.equal(res.choices?.length, 2);
});

// Tambahan aturan keamanan Section 5: nilai akhir tidak dianggap nilai TP
test('Permintaan ubah nilai akhir mapel dijelaskan dan tidak langsung mengubah TP', () => {
  const ctx = makeContext();
  const cmd = 'Ubah nilai akhir Matematika Aditya menjadi 90.';
  const guarded = enforceIntentGuardrails(
    cmd,
    parseAiIntent({
      type: 'update',
      targetScope: 'students',
      operation: 'set',
      targets: [{ studentName: 'Aditya', value: 90 }],
      tpNumber: 1,
      targetField: 'tp', // model keliru mengira TP
    }),
  );
  const res = executeAiIntent(ctx, guarded, cmd);
  assert.equal(res.kind, 'clarify');
  assert.match(res.reply, /rata-rata seluruh TP/i);
});

// Helper proposal untuk pengujian konfirmasi (9, 10, 12)
function makeStoredProposal(overrides: Partial<StoredProposal> = {}): StoredProposal {
  return {
    id: IDS.proposalId,
    userId: IDS.userId,
    conversationId: null,
    status: 'pending',
    createdAt: new Date().toISOString(),
    payload: {
      classId: IDS.classId,
      classLabel: '2 (dua)',
      academicYearLabel: '2025-2026',
      termId: IDS.termId,
      semester: 2,
      classSubjectId: IDS.subjectId,
      subjectName: 'Matematika',
      goalId: IDS.tp1Id,
      tpUrutan: 1,
      tpText: 'Mengukur panjang',
      operation: 'set',
      items: [
        { enrollmentId: IDS.aditya, nomorUrut: 1, studentName: 'Aditya Pratama', oldScore: 50, newScore: 85 },
        { enrollmentId: IDS.alya, nomorUrut: 2, studentName: 'Alya Putri Ramadhani', oldScore: 50, newScore: 90 },
      ],
      skippedNotes: [],
    },
    ...overrides,
  };
}

// 9. Pengguna membatalkan perubahan -> tidak ada data yang berubah
test('Membatalkan pratinjau tidak memanggil saveScore dan menandai status cancelled', async () => {
  let savedCalls = 0;
  let finalStatus = '';
  const res = await executeProposalConfirmation({
    isAdmin: true,
    userId: IDS.userId,
    action: 'cancel',
    proposal: makeStoredProposal(),
    verifyGoalScope: async () => true,
    fetchActiveClassEnrollments: async () => new Set([IDS.aditya, IDS.alya]),
    fetchCurrentScores: async () => ({ [IDS.aditya]: 50, [IDS.alya]: 50 }),
    saveScore: async () => {
      savedCalls++;
      return { ok: true, value: 85 };
    },
    writeAudits: async () => {},
    updateProposalStatus: async (s) => {
      finalStatus = s;
    },
  });

  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.status, 'cancelled');
  assert.equal(savedCalls, 0);
  assert.equal(finalStatus, 'cancelled');
});

// 10. Pengguna tanpa hak admin mencoba mengubah nilai
test('Pengguna non-admin ditolak (403) dan tidak dapat menerapkan perubahan nilai', async () => {
  let savedCalls = 0;
  const res = await executeProposalConfirmation({
    isAdmin: false,
    userId: IDS.userId,
    action: 'apply',
    proposal: makeStoredProposal(),
    verifyGoalScope: async () => true,
    fetchActiveClassEnrollments: async () => new Set([IDS.aditya, IDS.alya]),
    fetchCurrentScores: async () => ({ [IDS.aditya]: 50, [IDS.alya]: 50 }),
    saveScore: async () => {
      savedCalls++;
      return { ok: true, value: 85 };
    },
    writeAudits: async () => {},
    updateProposalStatus: async () => {},
  });

  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.statusCode, 403);
  assert.equal(savedCalls, 0);
});

// 11. AI gagal atau 9Router tidak aktif (timeout, network error, model hilang, JSON rusak)
test('9Router gagal/tidak aktif ditangani dengan pesan aman dalam bahasa Indonesia', async () => {
  const env = readOllamaEnv({ apiKey: 'test-key-9router' });
  assert.equal(env.baseUrl, DEFAULT_OLLAMA_BASE_URL);
  assert.equal(env.model, DEFAULT_OLLAMA_MODEL);
  assert.deepEqual(buildOllamaChatRequest(env.model, [{ role: 'user', content: 'hai' }]).response_format, { type: 'json_object' });

  // Jaringan putus / 9Router tidak aktif
  await assert.rejects(
    () =>
      callOllamaJson({
        ...env,
        messages: [{ role: 'user', content: 'hai' }],
        fetchImpl: async () => {
          throw new TypeError('fetch failed');
        },
      }),
    (err: unknown) => err instanceof AiError && err.code === 'network' && /9Router tidak aktif/i.test(aiUserMessage(err)),
  );

  // Timeout
  const slowFetch: typeof fetch = (_u, init) =>
    new Promise((_res, rej) =>
      init!.signal!.addEventListener('abort', () => rej(Object.assign(new Error('abort'), { name: 'AbortError' }))),
    );
  await assert.rejects(
    () => callOllamaJson({ ...env, timeoutMs: 20, messages: [{ role: 'user', content: 'hai' }], fetchImpl: slowFetch }),
    (err: unknown) => err instanceof AiError && err.code === 'timeout',
  );

  // Model tidak ditemukan (404)
  await assert.rejects(
    () =>
      callOllamaJson({
        ...env,
        messages: [{ role: 'user', content: 'hai' }],
        fetchImpl: async () => new Response(JSON.stringify({ error: "model 'qwen3.5:4b' not found" }), { status: 404 }),
      }),
    (err: unknown) => err instanceof AiError && err.code === 'model_missing',
  );

  // Ekstraksi JSON dari tag <think> atau pagar markdown
  assert.deepEqual(extractAiJson('<think>berpikir</think>\n```json\n{"type":"chat","message":"ok"}\n```'), {
    type: 'chat',
    message: 'ok',
  });
  assert.throws(() => extractAiJson('teks tanpa json'), AiError);
});

// 12. Perubahan valid tersimpan melalui saveScore + menulis audit AI Assistant
test('Konfirmasi valid memvalidasi ulang, memanggil saveScore, menulis audit, dan menandai applied', async () => {
  const dbScores = new Map<string, number>([
    [`${IDS.aditya}|${IDS.tp1Id}`, 50],
    [`${IDS.alya}|${IDS.tp1Id}`, 50],
  ]);
  const writtenAudits: AuditEntryInput[] = [];
  let proposalStatus = '';

  const res = await executeProposalConfirmation({
    isAdmin: true,
    userId: IDS.userId,
    action: 'apply',
    proposal: makeStoredProposal(),
    verifyGoalScope: async (g, cs, t, c) => g === IDS.tp1Id && cs === IDS.subjectId && t === IDS.termId && c === IDS.classId,
    fetchActiveClassEnrollments: async () => new Set([IDS.aditya, IDS.alya]),
    fetchCurrentScores: async () => ({ [IDS.aditya]: 50, [IDS.alya]: 50 }),
    saveScore: async (enrollmentId, goalId, raw) => {
      const val = Number(raw);
      dbScores.set(`${enrollmentId}|${goalId}`, val);
      return { ok: true, value: val };
    },
    writeAudits: async (entries) => {
      writtenAudits.push(...entries);
    },
    updateProposalStatus: async (s) => {
      proposalStatus = s;
    },
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.status, 'applied');
    assert.equal(res.appliedCount, 2);
  }
  assert.equal(dbScores.get(`${IDS.aditya}|${IDS.tp1Id}`), 85);
  assert.equal(dbScores.get(`${IDS.alya}|${IDS.tp1Id}`), 90);
  assert.equal(proposalStatus, 'applied');
  assert.equal(writtenAudits.length, 2);
  assert.deepEqual(
    writtenAudits.map((a) => [a.studentName, a.oldScore, a.newScore, a.tpUrutan]),
    [
      ['Aditya Pratama', 50, 85, 1],
      ['Alya Putri Ramadhani', 50, 90, 1],
    ],
  );
});

// Pengamanan token fallback & server-side re-validation
test('Token fallback bertanda tangan menolak manipulasi dan migrasi 0004 melindungi tabel audit', () => {
  const proposal = makeStoredProposal();
  const token = signFallbackProposal({
    proposalId: proposal.id,
    userId: IDS.userId,
    exp: Date.now() + 60_000,
    payload: proposal.payload,
  });
  assert.equal(verifyFallbackProposal(token, IDS.userId, proposal.id).ok, true);
  assert.equal(verifyFallbackProposal(token + 'x', IDS.userId, proposal.id).ok, false);
  assert.equal(verifyFallbackProposal(token, 'other-user', proposal.id).ok, false);

  const sql = readFileSync(join(ROOT, 'supabase/migrations/0004_ai_assistant.sql'), 'utf8');
  assert.match(sql, /ai_score_audits/);
  assert.match(sql, /source text not null default 'AI Assistant' check \(source = 'AI Assistant'\)/);
  assert.match(sql, /before update or delete on ai_score_audits/);
  assert.match(sql, /public\.is_admin\(\)/);

  const clientCode = readFileSync(join(ROOT, 'src/components/AiAssistant.tsx'), 'utf8');
  assert.doesNotMatch(clientCode, /OLLAMA_|11434|QWEN_/);
});
