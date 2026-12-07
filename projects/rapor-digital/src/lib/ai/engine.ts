// Mesin deterministik untuk menjawab pertanyaan dan menyusun pratinjau perubahan nilai.
// Tidak ada perubahan database yang dilakukan di sini; semua mutasi hanya berupa proposal pratinjau.

import { gradeOf } from '../scores/calc.ts';
import { parseScoreInput } from '../scores/parse.ts';
import type { AiIntent } from './schema.ts';
import { resolveStudentName, type ClassRosterStudent } from './students.ts';

export type GoalInfo = {
  id: string;
  urutan: number;
  teks: string;
};

export type SubjectInfo = {
  id: string;
  namaTampil: string;
};

export type AiResolvedContext = {
  pathname: string;
  classId: string | null;
  classLabel: string;
  academicYearLabel: string;
  termId: string | null;
  semester: number | null;
  classSubjectId: string | null;
  subjectName: string | null;
  activeGoal: GoalInfo | null;
  goals: GoalInfo[];
  subjects: SubjectInfo[];
  roster: ClassRosterStudent[];
  /** enrollmentId -> goalId -> nilai */
  scores: Record<string, Record<string, number>>;
};

export type ProposalItem = {
  enrollmentId: string;
  nomorUrut: number;
  studentName: string;
  oldScore: number | null;
  newScore: number | null; // null hanya jika operasi 'clear'
};

export type AiProposalPayload = {
  classId: string;
  classLabel: string;
  academicYearLabel: string;
  termId: string;
  semester: number;
  classSubjectId: string;
  subjectName: string;
  goalId: string;
  tpUrutan: number;
  tpText: string;
  operation: 'set' | 'add' | 'subtract' | 'clear';
  items: ProposalItem[];
  skippedNotes: string[];
};

export type ClarifyChoice = {
  label: string;
  command: string;
};

export type TableData = {
  headers: string[];
  rows: string[][];
};

export type AiEngineResult =
  | {
      kind: 'answer';
      reply: string;
      table?: TableData;
    }
  | {
      kind: 'proposal';
      reply: string;
      proposal: AiProposalPayload;
    }
  | {
      kind: 'clarify';
      reply: string;
      choices?: ClarifyChoice[];
    }
  | {
      kind: 'error';
      reply: string;
    };

const fmtScore = (n: number | null | undefined): string =>
  n === null || n === undefined ? '–' : String(n).replace('.', ',');

const round2 = (n: number): number => Math.round(n * 100) / 100;

function validateNumericScore(n: number): { ok: true; value: number } | { ok: false; message: string } {
  if (!Number.isFinite(n)) return { ok: false, message: 'Nilai harus berupa angka yang valid.' };
  if (n < 0 || n > 100) {
    return { ok: false, message: `Nilai ${fmtScore(n)} di luar rentang yang diizinkan (0–100).` };
  }
  const rounded = round2(n);
  const parsed = parseScoreInput(String(rounded));
  if (parsed.kind !== 'value') {
    return { ok: false, message: parsed.kind === 'error' ? parsed.message : 'Nilai tidak valid.' };
  }
  return { ok: true, value: parsed.value };
}

function getStudentFinalGrade(ctx: AiResolvedContext, enrollmentId: string) {
  const map = ctx.scores[enrollmentId] ?? {};
  const vals = ctx.goals.map((g) => map[g.id]).filter((v): v is number => typeof v === 'number');
  return gradeOf(vals);
}

function resolveGoalForIntent(
  ctx: AiResolvedContext,
  tpNumber: number | null,
  useActiveTp: boolean,
): { goal: GoalInfo | null; notFoundMsg?: string } {
  if (tpNumber !== null) {
    const found = ctx.goals.find((g) => g.urutan === tpNumber) ?? null;
    if (!found) {
      const avail = ctx.goals.map((g) => `TP ${g.urutan}`).join(', ') || 'belum ada';
      return {
        goal: null,
        notFoundMsg: `TP ${tpNumber} tidak ditemukan pada mata pelajaran ${ctx.subjectName ?? 'ini'} (tersedia: ${avail}).`,
      };
    }
    return { goal: found };
  }
  if (useActiveTp && ctx.activeGoal) {
    return { goal: ctx.activeGoal };
  }
  return { goal: null };
}

function formatContextHeader(ctx: AiResolvedContext): string {
  const parts = [
    ctx.classLabel ? `Kelas ${ctx.classLabel}` : null,
    ctx.academicYearLabel ? `TA ${ctx.academicYearLabel}` : null,
    ctx.semester ? `Semester ${ctx.semester}` : null,
    ctx.subjectName ?? null,
  ].filter(Boolean);
  return parts.join(' · ');
}

function checkSubjectMismatch(ctx: AiResolvedContext, subjectHint: string | null): string | null {
  if (!subjectHint) return null;
  const hint = subjectHint.toLowerCase().trim();
  if (!hint) return null;
  if (ctx.subjectName && ctx.subjectName.toLowerCase().includes(hint)) return null;
  const matched = ctx.subjects.find((s) => s.namaTampil.toLowerCase().includes(hint));
  if (matched && matched.id !== ctx.classSubjectId) {
    return `Saat ini Anda sedang membuka mata pelajaran **${ctx.subjectName ?? '-'}**, bukan **${matched.namaTampil}**. Silakan pilih mata pelajaran ${matched.namaTampil} terlebih dahulu agar perubahan tetap sesuai konteks halaman aktif.`;
  }
  return null;
}

function handleQuery(ctx: AiResolvedContext, intent: Extract<AiIntent, { type: 'query' }>): AiEngineResult {
  if (!ctx.classId || !ctx.termId) {
    return { kind: 'error', reply: 'Belum ada kelas atau semester aktif yang dipilih di aplikasi.' };
  }

  if (intent.queryKind === 'context_info') {
    const tpInfo = ctx.activeGoal ? `TP ${ctx.activeGoal.urutan}: ${ctx.activeGoal.teks}` : 'Belum ada TP dipilih';
    return {
      kind: 'answer',
      reply: [
        `Konteks halaman saat ini:`,
        `- Kelas: ${ctx.classLabel || '-'}`,
        `- Tahun ajaran: ${ctx.academicYearLabel || '-'}`,
        `- Semester: ${ctx.semester ?? '-'}`,
        `- Mata pelajaran: ${ctx.subjectName ?? '-'}`,
        `- TP aktif: ${tpInfo}`,
        `- Jumlah siswa aktif: ${ctx.roster.length}`,
      ].join('\n'),
    };
  }

  if (!ctx.classSubjectId || !ctx.subjectName) {
    return { kind: 'error', reply: 'Belum ada mata pelajaran aktif pada kelas ini.' };
  }
  if (ctx.roster.length === 0) {
    return { kind: 'answer', reply: `Belum ada siswa aktif di Kelas ${ctx.classLabel}.` };
  }

  const subjectWarn = checkSubjectMismatch(ctx, intent.subjectHint);
  if (subjectWarn) {
    return { kind: 'clarify', reply: subjectWarn };
  }

  // Tentukan TP target jika ditanya per TP
  const goalCheck = resolveGoalForIntent(ctx, intent.tpNumber, intent.useActiveTp);
  if (goalCheck.notFoundMsg) {
    return { kind: 'error', reply: goalCheck.notFoundMsg };
  }

  // Untuk pertanyaan yang bisa merujuk ke TP aktif atau nilai akhir mapel
  const targetGoal =
    goalCheck.goal ?? (intent.scope === 'subject_final' ? null : intent.tpNumber === null && !intent.useActiveTp ? null : ctx.activeGoal);

  if (intent.queryKind === 'tp_recap') {
    if (ctx.goals.length === 0) {
      return { kind: 'answer', reply: `Belum ada Tujuan Pembelajaran (TP) pada mata pelajaran ${ctx.subjectName}.` };
    }
    const rows = ctx.goals.map((g) => {
      const vals = ctx.roster
        .map((s) => ctx.scores[s.enrollmentId]?.[g.id])
        .filter((v): v is number => typeof v === 'number');
      if (vals.length === 0) {
        return [`TP ${g.urutan}`, `0/${ctx.roster.length}`, '–', '–', '–'];
      }
      const mean = round2(vals.reduce((a, b) => a + b, 0) / vals.length);
      return [
        `TP ${g.urutan}`,
        `${vals.length}/${ctx.roster.length}`,
        fmtScore(mean),
        fmtScore(Math.max(...vals)),
        fmtScore(Math.min(...vals)),
      ];
    });
    return {
      kind: 'answer',
      reply: `Rekap nilai per TP untuk **${ctx.subjectName}** (${formatContextHeader(ctx)}):`,
      table: {
        headers: ['TP', 'Terisi', 'Rata-rata', 'Tertinggi', 'Terendah'],
        rows,
      },
    };
  }

  if (intent.queryKind === 'student_score') {
    if (intent.studentNames.length === 0) {
      return { kind: 'clarify', reply: 'Sebutkan nama siswa yang ingin dilihat nilainya.' };
    }
    const matchedStudents: ClassRosterStudent[] = [];
    for (const name of intent.studentNames) {
      const res = resolveStudentName(name, ctx.roster);
      if (res.kind === 'not_found') {
        return { kind: 'error', reply: `Siswa bernama "${name}" tidak ditemukan di Kelas ${ctx.classLabel}.` };
      }
      if (res.kind === 'ambiguous') {
        return {
          kind: 'clarify',
          reply: `Nama "${name}" cocok dengan beberapa siswa. Pilih siswa yang dimaksud:\n${res.candidates.map((c) => `- ${c.nomorUrut}. ${c.nama}`).join('\n')}`,
          choices: res.candidates.map((c) => ({
            label: c.nama,
            command: targetGoal ? `Berapa nilai ${c.nama} pada TP ${targetGoal.urutan}?` : `Berapa nilai ${c.nama}?`,
          })),
        };
      }
      matchedStudents.push(res.student);
    }

    if (targetGoal) {
      const rows = matchedStudents.map((s) => {
        const val = ctx.scores[s.enrollmentId]?.[targetGoal.id];
        return [s.nama, fmtScore(val)];
      });
      return {
        kind: 'answer',
        reply: `Nilai **${ctx.subjectName} — TP ${targetGoal.urutan}**:`,
        table: { headers: ['Nama siswa', `Nilai TP ${targetGoal.urutan}`], rows },
      };
    }

    const headers = ['Nama siswa', ...ctx.goals.map((g) => `TP ${g.urutan}`), 'Nilai Akhir'];
    const rows = matchedStudents.map((s) => {
      const fin = getStudentFinalGrade(ctx, s.enrollmentId).final;
      return [
        s.nama,
        ...ctx.goals.map((g) => fmtScore(ctx.scores[s.enrollmentId]?.[g.id])),
        fmtScore(fin),
      ];
    });
    return {
      kind: 'answer',
      reply: `Rincian nilai **${ctx.subjectName}** (Semester ${ctx.semester}):`,
      table: { headers, rows },
    };
  }

  // Untuk highest, lowest, below, above, average, final_scores:
  // Pilih sumber nilai: TP tertentu jika disebut / activeGoal jika di halaman Nilai (kecuali scope = subject_final).
  const evalGoal =
    goalCheck.goal ??
    (intent.scope === 'subject_final' || intent.queryKind === 'final_scores'
      ? null
      : ctx.activeGoal && intent.queryKind !== 'average'
        ? ctx.activeGoal
        : null);

  const getMetric = (s: ClassRosterStudent): number | null => {
    if (evalGoal) {
      const v = ctx.scores[s.enrollmentId]?.[evalGoal.id];
      return typeof v === 'number' ? v : null;
    }
    return getStudentFinalGrade(ctx, s.enrollmentId).final;
  };
  const metricLabel = evalGoal ? `TP ${evalGoal.urutan}` : 'Nilai Akhir Mapel';

  const entries = ctx.roster.map((s) => ({ student: s, score: getMetric(s) }));
  const filled = entries.filter((e): e is { student: ClassRosterStudent; score: number } => e.score !== null);

  if (intent.queryKind === 'final_scores') {
    return {
      kind: 'answer',
      reply: `Daftar nilai akhir **${ctx.subjectName}** (${formatContextHeader(ctx)}):`,
      table: {
        headers: ['No', 'Nama siswa', 'Nilai Akhir'],
        rows: entries.map((e) => [String(e.student.nomorUrut), e.student.nama, fmtScore(e.score)]),
      },
    };
  }

  if (filled.length === 0) {
    return {
      kind: 'answer',
      reply: `Belum ada nilai yang tersimpan untuk **${ctx.subjectName}** (${metricLabel}) di Kelas ${ctx.classLabel}.`,
    };
  }

  if (intent.queryKind === 'average') {
    const avg = round2(filled.reduce((a, e) => a + e.score, 0) / filled.length);
    const lines = [
      `Rata-rata **${metricLabel}** pada **${ctx.subjectName}** (${ctx.classLabel}, Semester ${ctx.semester}) adalah **${fmtScore(avg)}** dari ${filled.length} dari ${ctx.roster.length} siswa yang memiliki nilai.`,
    ];
    if (!evalGoal && ctx.activeGoal) {
      const tpVals = ctx.roster
        .map((s) => ctx.scores[s.enrollmentId]?.[ctx.activeGoal!.id])
        .filter((v): v is number => typeof v === 'number');
      if (tpVals.length > 0) {
        const tpAvg = round2(tpVals.reduce((a, b) => a + b, 0) / tpVals.length);
        lines.push(`(Sebagai info tambahan, rata-rata pada TP aktif **TP ${ctx.activeGoal.urutan}** adalah **${fmtScore(tpAvg)}** dari ${tpVals.length} siswa.)`);
      }
    }
    return { kind: 'answer', reply: lines.join('\n') };
  }

  if (intent.queryKind === 'highest') {
    const maxVal = Math.max(...filled.map((e) => e.score));
    const winners = filled.filter((e) => e.score === maxVal);
    return {
      kind: 'answer',
      reply: `Siswa dengan nilai tertinggi pada **${ctx.subjectName}** (${metricLabel}) adalah **${winners.map((w) => w.student.nama).join(', ')}** dengan nilai **${fmtScore(maxVal)}**.`,
      table: {
        headers: ['Nama siswa', metricLabel],
        rows: winners.map((w) => [w.student.nama, fmtScore(w.score)]),
      },
    };
  }

  if (intent.queryKind === 'lowest') {
    const minVal = Math.min(...filled.map((e) => e.score));
    const losers = filled.filter((e) => e.score === minVal);
    return {
      kind: 'answer',
      reply: `Siswa dengan nilai terendah pada **${ctx.subjectName}** (${metricLabel}) adalah **${losers.map((w) => w.student.nama).join(', ')}** dengan nilai **${fmtScore(minVal)}**.`,
      table: {
        headers: ['Nama siswa', metricLabel],
        rows: losers.map((w) => [w.student.nama, fmtScore(w.score)]),
      },
    };
  }

  if (intent.queryKind === 'below' || intent.queryKind === 'above') {
    if (intent.threshold === null || !Number.isFinite(intent.threshold)) {
      return {
        kind: 'clarify',
        reply: 'Sebutkan batas nilai yang ingin dicari (misalnya: "Tampilkan siswa yang nilainya di bawah 75").',
      };
    }
    const thr = intent.threshold;
    const isBelow = intent.queryKind === 'below';
    const matched = filled
      .filter((e) => (isBelow ? e.score < thr : e.score > thr))
      .sort((a, b) => (isBelow ? a.score - b.score : b.score - a.score));

    if (matched.length === 0) {
      return {
        kind: 'answer',
        reply: `Tidak ada siswa dengan nilai ${isBelow ? 'di bawah' : 'di atas'} ${fmtScore(thr)} pada **${ctx.subjectName}** (${metricLabel}).`,
      };
    }
    return {
      kind: 'answer',
      reply: `Ditemukan **${matched.length} siswa** dengan nilai ${isBelow ? 'di bawah' : 'di atas'} ${fmtScore(thr)} pada **${ctx.subjectName}** (${metricLabel}):`,
      table: {
        headers: ['No', 'Nama siswa', metricLabel],
        rows: matched.map((m) => [String(m.student.nomorUrut), m.student.nama, fmtScore(m.score)]),
      },
    };
  }

  return { kind: 'error', reply: 'Pertanyaan tidak dapat diproses.' };
}

function handleUpdate(
  ctx: AiResolvedContext,
  intent: Extract<AiIntent, { type: 'update' }>,
  rawUserMessage: string,
): AiEngineResult {
  if (!ctx.classId || !ctx.termId || ctx.semester === null) {
    return { kind: 'error', reply: 'Belum ada kelas atau semester aktif. Buka halaman Nilai atau Rekap terlebih dahulu.' };
  }
  if (!ctx.classSubjectId || !ctx.subjectName) {
    return { kind: 'error', reply: 'Belum ada mata pelajaran aktif di kelas ini.' };
  }
  if (ctx.roster.length === 0) {
    return { kind: 'error', reply: `Belum ada siswa aktif di Kelas ${ctx.classLabel}.` };
  }

  const subjectWarn = checkSubjectMismatch(ctx, intent.subjectHint);
  if (subjectWarn) {
    return { kind: 'clarify', reply: subjectWarn };
  }

  // Aturan khusus Section 5: jangan anggap nilai akhir sama dengan nilai TP
  if (intent.targetField === 'final_score') {
    const tpChoices: ClarifyChoice[] = ctx.goals.slice(0, 5).map((g) => ({
      label: `Lihat nilai akhir`,
      command: 'Tampilkan daftar nilai akhir mata pelajaran ini.',
    }));
    const activeChoice = ctx.activeGoal
      ? [{ label: `Ubah TP ${ctx.activeGoal.urutan}`, command: `Saya ingin mengubah nilai TP ${ctx.activeGoal.urutan}` }]
      : [];
    return {
      kind: 'clarify',
      reply: [
        `Nilai akhir mata pelajaran **${ctx.subjectName}** tidak dapat diubah langsung karena dihitung otomatis dari rata-rata seluruh TP yang terisi (dibulatkan 0,5 ke atas).`,
        '',
        'Apakah Anda ingin mengubah nilai pada **TP tertentu** atau hanya ingin **melihat daftar nilai akhir** saat ini?',
      ].join('\n'),
      choices: [...activeChoice, ...tpChoices.slice(0, 1)],
    };
  }

  if (ctx.goals.length === 0) {
    return { kind: 'error', reply: `Belum ada Tujuan Pembelajaran (TP) untuk mata pelajaran ${ctx.subjectName}.` };
  }

  // Pastikan TP jelas sebelum membuat pratinjau
  const goalRes = resolveGoalForIntent(ctx, intent.tpNumber, intent.useActiveTp);
  if (goalRes.notFoundMsg) {
    return { kind: 'error', reply: goalRes.notFoundMsg };
  }
  if (!goalRes.goal) {
    const tpList = ctx.goals.map((g) => `TP ${g.urutan}`).join(', ');
    const activeNote = ctx.activeGoal ? ` (TP yang sedang dibuka: **TP ${ctx.activeGoal.urutan}**)` : '';
    const choices: ClarifyChoice[] = ctx.goals.slice(0, 6).map((g) => ({
      label: `TP ${g.urutan}`,
      command: `${rawUserMessage.trim().replace(/[.!?]+$/, '')} pada TP ${g.urutan}`,
    }));
    return {
      kind: 'clarify',
      reply: `Perintah belum menyebutkan **TP** mana yang ingin diubah${activeNote}. Pilih TP tujuan (${tpList}):`,
      choices,
    };
  }
  const goal = goalRes.goal;

  // Validasi nilai masukan
  const validateOpValue = (rawVal: number | null): { ok: true; value: number | null } | { ok: false; message: string } => {
    if (intent.operation === 'clear') return { ok: true, value: null };
    if (rawVal === null || !Number.isFinite(rawVal)) {
      return { ok: false, message: 'Nilai baru atau besar perubahan tidak disebutkan dengan jelas.' };
    }
    if (intent.operation === 'set') {
      return validateNumericScore(rawVal);
    }
    if (rawVal <= 0 || rawVal > 100) {
      return { ok: false, message: `Poin perubahan (${fmtScore(rawVal)}) harus bernilai antara 1 hingga 100.` };
    }
    return { ok: true, value: round2(rawVal) };
  };

  const items: ProposalItem[] = [];
  const skippedNotes: string[] = [];

  if (intent.targetScope === 'all_students') {
    const vCheck = validateOpValue(intent.value);
    if (!vCheck.ok) return { kind: 'error', reply: vCheck.message };
    const opVal = vCheck.value;

    const outOfRangeNames: string[] = [];
    for (const s of ctx.roster) {
      const oldVal = ctx.scores[s.enrollmentId]?.[goal.id];
      const oldScore = typeof oldVal === 'number' ? oldVal : null;

      if (intent.operation === 'add' || intent.operation === 'subtract') {
        if (oldScore === null) {
          skippedNotes.push(`${s.nama} belum memiliki nilai pada TP ${goal.urutan} (dilewati).`);
          continue;
        }
        const rawNext = intent.operation === 'add' ? oldScore + opVal! : oldScore - opVal!;
        const check = validateNumericScore(rawNext);
        if (!check.ok) {
          outOfRangeNames.push(`${s.nama} (${fmtScore(oldScore)} -> ${fmtScore(rawNext)})`);
          continue;
        }
        items.push({
          enrollmentId: s.enrollmentId,
          nomorUrut: s.nomorUrut,
          studentName: s.nama,
          oldScore,
          newScore: check.value,
        });
      } else {
        items.push({
          enrollmentId: s.enrollmentId,
          nomorUrut: s.nomorUrut,
          studentName: s.nama,
          oldScore,
          newScore: opVal,
        });
      }
    }

    if (outOfRangeNames.length > 0) {
      return {
        kind: 'error',
        reply: `Perubahan ditolak karena hasil nilai berada di luar rentang 0–100 untuk: ${outOfRangeNames.join(', ')}.`,
      };
    }
    if (items.length === 0) {
      return {
        kind: 'error',
        reply: `Belum ada siswa yang memiliki nilai pada TP ${goal.urutan} untuk diubah.`,
      };
    }
  } else {
    if (intent.targets.length === 0) {
      return { kind: 'clarify', reply: 'Sebutkan nama siswa yang nilainya ingin diubah.' };
    }
    const seenIds = new Set<string>();
    const missingNames: string[] = [];

    for (const t of intent.targets) {
      const res = resolveStudentName(t.studentName, ctx.roster);
      if (res.kind === 'not_found') {
        missingNames.push(t.studentName);
        continue;
      }
      if (res.kind === 'ambiguous') {
        return {
          kind: 'clarify',
          reply: `Nama **"${t.studentName}"** cocok dengan beberapa siswa di Kelas ${ctx.classLabel}. Pilih siswa yang benar:\n${res.candidates.map((c) => `- ${c.nomorUrut}. ${c.nama}`).join('\n')}`,
          choices: res.candidates.map((c) => ({
            label: c.nama,
            command: rawUserMessage.replace(new RegExp(t.studentName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), c.nama),
          })),
        };
      }

      if (seenIds.has(res.student.enrollmentId)) continue;
      seenIds.add(res.student.enrollmentId);

      const vCheck = validateOpValue(t.value ?? intent.value);
      if (!vCheck.ok) return { kind: 'error', reply: vCheck.message };
      const opVal = vCheck.value;

      const oldVal = ctx.scores[res.student.enrollmentId]?.[goal.id];
      const oldScore = typeof oldVal === 'number' ? oldVal : null;

      if (intent.operation === 'add' || intent.operation === 'subtract') {
        if (oldScore === null) {
          return {
            kind: 'error',
            reply: `${res.student.nama} belum memiliki nilai pada TP ${goal.urutan}, sehingga tidak dapat ${intent.operation === 'add' ? 'dinaikkan' : 'dikurangi'}.`,
          };
        }
        const rawNext = intent.operation === 'add' ? oldScore + opVal! : oldScore - opVal!;
        const check = validateNumericScore(rawNext);
        if (!check.ok) {
          return {
            kind: 'error',
            reply: `Perubahan ditolak untuk ${res.student.nama}: ${check.message}`,
          };
        }
        items.push({
          enrollmentId: res.student.enrollmentId,
          nomorUrut: res.student.nomorUrut,
          studentName: res.student.nama,
          oldScore,
          newScore: check.value,
        });
      } else {
        items.push({
          enrollmentId: res.student.enrollmentId,
          nomorUrut: res.student.nomorUrut,
          studentName: res.student.nama,
          oldScore,
          newScore: opVal,
        });
      }
    }

    if (missingNames.length > 0) {
      return {
        kind: 'error',
        reply: `Siswa tidak ditemukan di Kelas ${ctx.classLabel}: **${missingNames.join(', ')}**. Tidak ada data siswa baru yang dibuat.`,
      };
    }
  }

  const changedCount = items.filter((it) => it.oldScore !== it.newScore).length;
  if (changedCount === 0) {
    return {
      kind: 'answer',
      reply: `Nilai pada **TP ${goal.urutan}** sudah sama dengan nilai yang diminta; tidak ada perubahan yang perlu diterapkan.`,
    };
  }

  return {
    kind: 'proposal',
    reply: `Pratinjau perubahan nilai untuk **${ctx.subjectName} — TP ${goal.urutan}** (Kelas ${ctx.classLabel}, Semester ${ctx.semester}). Periksa lalu tekan **Terapkan Perubahan** untuk menyimpan:`,
    proposal: {
      classId: ctx.classId,
      classLabel: ctx.classLabel,
      academicYearLabel: ctx.academicYearLabel,
      termId: ctx.termId,
      semester: ctx.semester,
      classSubjectId: ctx.classSubjectId,
      subjectName: ctx.subjectName,
      goalId: goal.id,
      tpUrutan: goal.urutan,
      tpText: goal.teks,
      operation: intent.operation,
      items,
      skippedNotes,
    },
  };
}

export function executeAiIntent(
  ctx: AiResolvedContext,
  intent: AiIntent,
  rawUserMessage: string,
): AiEngineResult {
  if (intent.type === 'chat') {
    return { kind: 'answer', reply: intent.message };
  }
  if (intent.type === 'clarify') {
    return { kind: 'clarify', reply: intent.message };
  }
  if (intent.type === 'query') {
    return handleQuery(ctx, intent);
  }
  return handleUpdate(ctx, intent, rawUserMessage);
}
