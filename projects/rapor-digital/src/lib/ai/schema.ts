// Skema instruksi terstruktur untuk AI Assistant + penjagaan deterministik di server.
// AI tidak pernah menghasilkan SQL dan tidak pernah menyentuh database secara langsung.

import { AiError } from './ollama.ts';

export type QueryKind =
  | 'highest'
  | 'lowest'
  | 'below'
  | 'above'
  | 'average'
  | 'student_score'
  | 'tp_recap'
  | 'final_scores'
  | 'context_info';

export type UpdateOperation = 'set' | 'add' | 'subtract' | 'clear';

export type UpdateTarget = {
  studentName: string;
  value: number | null;
};

export type AiIntent =
  | {
      type: 'query';
      queryKind: QueryKind;
      threshold: number | null;
      studentNames: string[];
      tpNumber: number | null;
      useActiveTp: boolean;
      scope: 'tp' | 'subject_final' | null;
      subjectHint: string | null;
    }
  | {
      type: 'update';
      targetScope: 'students' | 'all_students';
      operation: UpdateOperation;
      targets: UpdateTarget[];
      value: number | null;
      tpNumber: number | null;
      useActiveTp: boolean;
      targetField: 'tp' | 'final_score';
      subjectHint: string | null;
    }
  | {
      type: 'clarify';
      message: string;
    }
  | {
      type: 'chat';
      message: string;
    };

const VALID_QUERY_KINDS = new Set<QueryKind>([
  'highest',
  'lowest',
  'below',
  'above',
  'average',
  'student_score',
  'tp_recap',
  'final_scores',
  'context_info',
]);

const VALID_OPERATIONS = new Set<UpdateOperation>(['set', 'add', 'subtract', 'clear']);

const toFiniteNumber = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.trim().replace(',', '.');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return null;
};

const toCleanText = (v: unknown, max = 160): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

const toPositiveInt = (v: unknown): number | null => {
  const n = toFiniteNumber(v);
  if (n === null || !Number.isInteger(n) || n < 1 || n > 20) return null;
  return n;
};

/** Memeriksa dan menormalkan JSON keluaran model menjadi AiIntent yang aman. */
export function parseAiIntent(raw: unknown): AiIntent {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new AiError('invalid', 'Format niat AI harus berupa objek JSON');
  }
  const obj = raw as Record<string, unknown>;
  const type = toCleanText(obj.type, 24).toLowerCase();

  if (type === 'chat') {
    const message = toCleanText(obj.message, 600);
    return {
      type: 'chat',
      message: message || 'Halo! Saya siap membantu membaca dan mengelola nilai siswa pada kelas aktif.',
    };
  }

  if (type === 'clarify') {
    const message = toCleanText(obj.message, 400);
    if (!message) throw new AiError('invalid', 'Pesan klarifikasi kosong');
    return { type: 'clarify', message };
  }

  if (type === 'query') {
    const queryKindRaw = toCleanText(obj.queryKind, 40) as QueryKind;
    if (!VALID_QUERY_KINDS.has(queryKindRaw)) {
      throw new AiError('invalid', 'Jenis pertanyaan tidak dikenali');
    }
    const rawNames = Array.isArray(obj.studentNames) ? obj.studentNames : [];
    const studentNames = rawNames
      .map((s) => toCleanText(s, 120))
      .filter((s) => s.length > 0)
      .slice(0, 50);

    const scopeRaw = toCleanText(obj.scope, 24);
    const scope = scopeRaw === 'tp' || scopeRaw === 'subject_final' ? scopeRaw : null;

    return {
      type: 'query',
      queryKind: queryKindRaw,
      threshold: toFiniteNumber(obj.threshold),
      studentNames,
      tpNumber: toPositiveInt(obj.tpNumber),
      useActiveTp: obj.useActiveTp === true,
      scope,
      subjectHint: toCleanText(obj.subjectHint, 100) || null,
    };
  }

  if (type === 'update') {
    const scopeRaw = toCleanText(obj.targetScope, 24);
    const targetScope = scopeRaw === 'all_students' ? 'all_students' : 'students';
    const opRaw = toCleanText(obj.operation, 24) as UpdateOperation;
    if (!VALID_OPERATIONS.has(opRaw)) {
      throw new AiError('invalid', 'Operasi perubahan nilai tidak valid');
    }
    const rawTargets = Array.isArray(obj.targets) ? obj.targets : [];
    const topValue = toFiniteNumber(obj.value);
    const targets: UpdateTarget[] = [];

    for (const item of rawTargets.slice(0, 60)) {
      if (typeof item === 'string') {
        const name = toCleanText(item, 120);
        if (name) targets.push({ studentName: name, value: topValue });
      } else if (typeof item === 'object' && item !== null) {
        const rec = item as Record<string, unknown>;
        const name = toCleanText(rec.studentName ?? rec.nama ?? rec.name, 120);
        const val = toFiniteNumber(rec.value ?? rec.nilai);
        if (name) targets.push({ studentName: name, value: val ?? topValue });
      }
    }

    const fieldRaw = toCleanText(obj.targetField, 24);
    const targetField = fieldRaw === 'final_score' ? 'final_score' : 'tp';

    return {
      type: 'update',
      targetScope,
      operation: opRaw,
      targets,
      value: topValue,
      tpNumber: toPositiveInt(obj.tpNumber),
      useActiveTp: obj.useActiveTp === true,
      targetField,
      subjectHint: toCleanText(obj.subjectHint, 100) || null,
    };
  }

  throw new AiError('invalid', 'Tipe instruksi AI tidak dikenal');
}

/** Mendeteksi nomor TP atau referensi "TP ini/aktif" langsung dari teks pengguna. */
export function detectExplicitTpInText(text: string): { tpNumber: number | null; useActiveTp: boolean } {
  const activeMatch = /\btp\s*(?:ini|aktif|sekarang|terpilih|yg\s+aktif|yang\s+aktif)\b/i.test(text);
  const numMatch = /\b(?:tp|tujuan\s+pembelajaran)\s*(?:ke[-\s]*)?(\d{1,2})\b/i.exec(text);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 20) {
      return { tpNumber: n, useActiveTp: false };
    }
  }
  return { tpNumber: null, useActiveTp: activeMatch };
}

/**
 * Penjagaan deterministik: memastikan model 4B tidak menebak TP secara diam-diam,
 * tidak mengira "nilai akhir" adalah TP, dan tidak menghapus nilai tanpa perintah eksplisit.
 */
export function enforceIntentGuardrails(userText: string, intent: AiIntent): AiIntent {
  if (intent.type !== 'update') {
    if (intent.type === 'query') {
      const explicit = detectExplicitTpInText(userText);
      if (explicit.tpNumber !== null) {
        return { ...intent, tpNumber: explicit.tpNumber, useActiveTp: false };
      }
      if (explicit.useActiveTp) {
        return { ...intent, tpNumber: null, useActiveTp: true };
      }
      // Jika pengguna bertanya tentang "mata pelajaran" atau "nilai akhir", jangan biarkan model menebak TP
      if (/mata\s+pelajaran|mapel|nilai\s+akhir|rata-rata\s+nilai\s+seluruh/i.test(userText)) {
        return { ...intent, tpNumber: null, useActiveTp: false, scope: 'subject_final' };
      }
    }
    return intent;
  }

  let next = { ...intent };

  // 1. Jika pengguna menyebut "nilai akhir" atau "nilai rapor", wajib ditangani sebagai final_score;
  // sebaliknya jangan biarkan model 4B menebak "final_score" hanya karena TP tidak disebut.
  if (/\bnilai\s+(?:akhir|rapor)\b/i.test(userText)) {
    next.targetField = 'final_score';
  } else {
    next.targetField = 'tp';
  }

  // 2. Pastikan TP tidak ditebak oleh model bila tidak disebut dalam perintah pengguna
  const explicit = detectExplicitTpInText(userText);
  if (explicit.tpNumber !== null) {
    next.tpNumber = explicit.tpNumber;
    next.useActiveTp = false;
  } else if (explicit.useActiveTp) {
    next.tpNumber = null;
    next.useActiveTp = true;
  } else {
    next.tpNumber = null;
    next.useActiveTp = false;
  }

  // 3. Cegah penghapusan tanpa kata kunci hapus/kosongkan
  if (next.operation === 'clear' && !/\b(hapus|kosongkan|hilangkan|reset)\b/i.test(userText)) {
    throw new AiError('invalid', 'Perintah hapus nilai tidak jelas');
  }

  // 4. Jika pengguna menyebut "semua siswa" / "seluruh siswa", pastikan targetScope benar
  if (/\b(semua|seluruh)\s+(siswa|murid|anak)\b/i.test(userText)) {
    next.targetScope = 'all_students';
  }

  return next;
}

export type PromptContextSummary = {
  classLabel: string;
  academicYearLabel: string;
  semester: number | null;
  subjectName: string | null;
  activeTpUrutan: number | null;
  availableTps: number[];
  studentCount: number;
};

export function buildIntentMessages(
  userMessage: string,
  ctx: PromptContextSummary,
  recentHistory: readonly { role: 'user' | 'assistant'; content: string }[],
) {
  const tpList = ctx.availableTps.length > 0 ? ctx.availableTps.map((n) => `TP ${n}`).join(', ') : 'belum ada';
  const system = [
    'Kamu adalah parser perintah AI Assistant Rapor Digital SD. Keluarkan HANYA satu objek JSON valid tanpa teks tambahan.',
    'Konteks halaman aktif:',
    `- Kelas: ${ctx.classLabel || 'belum dipilih'}`,
    `- Tahun ajaran: ${ctx.academicYearLabel || '-'}`,
    `- Semester: ${ctx.semester ?? '-'}`,
    `- Mata pelajaran: ${ctx.subjectName || 'belum dipilih'}`,
    `- TP aktif di layar: ${ctx.activeTpUrutan ? `TP ${ctx.activeTpUrutan}` : 'tidak ada'}`,
    `- TP tersedia: ${tpList}`,
    '',
    'Format JSON yang diizinkan:',
    '1) Pertanyaan data: {"type":"query","queryKind":"highest"|"lowest"|"below"|"above"|"average"|"student_score"|"tp_recap"|"final_scores"|"context_info","threshold":number|null,"studentNames":string[],"tpNumber":number|null,"useActiveTp":boolean,"scope":"tp"|"subject_final"|null,"subjectHint":string|null}',
    '2) Ubah/hapus nilai: {"type":"update","targetScope":"students"|"all_students","operation":"set"|"add"|"subtract"|"clear","targets":[{"studentName":string,"value":number|null}],"value":number|null,"tpNumber":number|null,"useActiveTp":boolean,"targetField":"tp"|"final_score","subjectHint":string|null}',
    '3) Percakapan umum: {"type":"chat","message":string}',
    '',
    'Aturan wajib:',
    '- Jangan mengarang angka nilai, jangan menulis SQL.',
    '- Untuk "update", isi tpNumber HANYA jika nomor TP disebut di pesan (mis. "TP 1" -> 1). Jika tidak disebut, isi null.',
    '- Isi useActiveTp: true HANYA jika pengguna menyebut "TP ini", "TP aktif", atau "TP sekarang".',
    '- Jika pengguna meminta ubah "nilai akhir" atau "nilai rapor", isi targetField: "final_score".',
    '- Untuk "Naikkan nilai semua siswa sebesar 5 poin pada TP 2" -> type:"update", targetScope:"all_students", operation:"add", value:5, tpNumber:2, targetField:"tp".',
    '- Untuk "Kurangi nilai semua siswa 3 poin pada TP 1" -> operation:"subtract", value:3, tpNumber:1.',
  ].join('\n');

  // Sertakan hingga 4 giliran percakapan terakhir agar konteks tindak lanjut tetap ringkas.
  const historySlice = recentHistory.slice(-4).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 300),
  }));

  return [
    { role: 'system' as const, content: system },
    ...historySlice,
    { role: 'user' as const, content: userMessage },
  ];
}
