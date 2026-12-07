// Layanan server AI Assistant Rapor: autentikasi admin, percakapan Ollama, persistensi riwayat, dan audit.

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { saveScore } from '@/app/(app)/nilai/actions';
import { isUuid } from '@/lib/scores/parse.ts';
import { executeAiIntent, type AiEngineResult, type AiProposalPayload, type ClarifyChoice, type TableData } from '../engine.ts';
import { aiUserMessage, callOllamaJson, readOllamaEnv } from '../ollama.ts';
import { buildIntentMessages, enforceIntentGuardrails, parseAiIntent } from '../schema.ts';
import { resolveAiContext, type PageContextInput } from './context.ts';
import {
  executeProposalConfirmation,
  markFallbackUsed,
  signFallbackProposal,
  verifyFallbackProposal,
  type AuditEntryInput,
  type ConfirmAction,
  type StoredProposal,
} from './proposal.ts';

export type AdminGuardResult =
  | { ok: true; user: User }
  | { ok: false; status: 401 | 403; error: string };

export async function requireAdminUser(supabase: SupabaseClient): Promise<AdminGuardResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, status: 401, error: 'Sesi berakhir. Silakan masuk kembali.' };
  }
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (isAdmin !== true) {
    return { ok: false, status: 403, error: 'Akses ditolak: hanya akun admin yang dapat menggunakan AI Assistant.' };
  }
  return { ok: true, user };
}

export type ChatMessageView = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  kind?: 'answer' | 'proposal' | 'clarify' | 'error';
  table?: TableData;
  choices?: ClarifyChoice[];
  proposal?: AiProposalPayload & {
    proposalId: string;
    status: 'pending' | 'applied' | 'cancelled' | 'failed';
    fallbackToken?: string;
  };
};

export type ContextSummaryView = {
  classLabel: string;
  academicYearLabel: string;
  semester: number | null;
  subjectName: string | null;
  activeTpUrutan: number | null;
  activeTpText: string | null;
  studentCount: number;
  goals: { id: string; urutan: number; teks: string }[];
};

const isMissingTableError = (err: { code?: string | null; message?: string | null } | null | undefined) =>
  !!err && (err.code === 'PGRST205' || err.code === '42P01' || /does not exist|schema cache/i.test(err.message ?? ''));

export function toContextSummary(ctx: Awaited<ReturnType<typeof resolveAiContext>>): ContextSummaryView {
  return {
    classLabel: ctx.classLabel,
    academicYearLabel: ctx.academicYearLabel,
    semester: ctx.semester,
    subjectName: ctx.subjectName,
    activeTpUrutan: ctx.activeGoal?.urutan ?? null,
    activeTpText: ctx.activeGoal?.teks ?? null,
    studentCount: ctx.roster.length,
    goals: ctx.goals,
  };
}

export async function loadInitialAiState(
  supabase: SupabaseClient,
  userId: string,
  pageParams: PageContextInput,
): Promise<{ context: ContextSummaryView; conversationId: string | null; messages: ChatMessageView[] }> {
  const ctx = await resolveAiContext(supabase, pageParams);
  const context = toContextSummary(ctx);

  const { data: convs, error: convErr } = await supabase
    .from('ai_conversations')
    .select('id')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(1);

  if (convErr) {
    // Jika migrasi 0004 belum dijalankan, kembalikan konteks tanpa mematahkan halaman
    return { context, conversationId: null, messages: [] };
  }

  const convId = (convs?.[0]?.id as string | undefined) ?? null;
  if (!convId) {
    return { context, conversationId: null, messages: [] };
  }

  const { data: msgRows } = await supabase
    .from('ai_messages')
    .select('id,role,content,metadata,created_at')
    .eq('conversation_id', convId)
    .order('created_at', { ascending: true })
    .limit(40);

  const proposalIds = new Set<string>();
  for (const r of (msgRows ?? []) as { metadata: Record<string, unknown> | null }[]) {
    const pid = (r.metadata?.proposal as { proposalId?: unknown } | undefined)?.proposalId;
    if (typeof pid === 'string' && isUuid(pid)) proposalIds.add(pid);
  }

  const statusMap = new Map<string, 'pending' | 'applied' | 'cancelled' | 'failed'>();
  if (proposalIds.size > 0) {
    const { data: props } = await supabase
      .from('ai_change_proposals')
      .select('id,status')
      .in('id', [...proposalIds]);
    for (const p of (props ?? []) as { id: string; status: string }[]) {
      if (p.status === 'pending' || p.status === 'applied' || p.status === 'cancelled' || p.status === 'failed') {
        statusMap.set(p.id, p.status);
      }
    }
  }

  const messages: ChatMessageView[] = ((msgRows ?? []) as {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    metadata: Record<string, unknown> | null;
    created_at: string;
  }[]).map((m) => {
    const meta = m.metadata ?? {};
    const rawProposal = meta.proposal as ChatMessageView['proposal'] | undefined;
    const syncedStatus = rawProposal?.proposalId ? (statusMap.get(rawProposal.proposalId) ?? rawProposal.status) : undefined;
    return {
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.created_at,
      kind: meta.kind as ChatMessageView['kind'],
      table: meta.table as TableData | undefined,
      choices: meta.choices as ClarifyChoice[] | undefined,
      proposal: rawProposal ? { ...rawProposal, status: syncedStatus ?? 'pending' } : undefined,
    };
  });

  return { context, conversationId: convId, messages };
}

export async function handleAiChatTurn(opts: {
  supabase: SupabaseClient;
  user: User;
  message: string;
  pageParams: PageContextInput;
  conversationId?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<{
  conversationId: string | null;
  context: ContextSummaryView;
  userMessage: ChatMessageView;
  assistantMessage: ChatMessageView;
}> {
  const { supabase, user, message, pageParams, fetchImpl } = opts;
  const ctx = await resolveAiContext(supabase, pageParams);
  const context = toContextSummary(ctx);

  // Pastikan ada conversationId jika tabel riwayat tersedia
  let convId: string | null = opts.conversationId && isUuid(opts.conversationId) ? opts.conversationId : null;
  let persistenceOk = true;

  if (!convId) {
    const { data: created, error } = await supabase
      .from('ai_conversations')
      .insert({
        user_id: user.id,
        class_id: ctx.classId,
        term_id: ctx.termId,
        class_subject_id: ctx.classSubjectId,
      })
      .select('id')
      .single();
    if (error) {
      if (isMissingTableError(error)) persistenceOk = false;
    } else {
      convId = created.id as string;
    }
  }

  let recentHistory: { role: 'user' | 'assistant'; content: string }[] = [];
  if (convId && persistenceOk) {
    const { data: histRows } = await supabase
      .from('ai_messages')
      .select('role,content')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: false })
      .limit(6);
    recentHistory = ((histRows ?? []) as { role: 'user' | 'assistant'; content: string }[]).reverse();
  }

  const nowIso = new Date().toISOString();
  let userMsgId: string = randomUUID();
  if (convId && persistenceOk) {
    const { data: insUser } = await supabase
      .from('ai_messages')
      .insert({ conversation_id: convId, role: 'user', content: message })
      .select('id,created_at')
      .single();
    if (insUser?.id) userMsgId = insUser.id as string;
  }

  let engineResult: AiEngineResult;
  try {
    const env = readOllamaEnv({
      baseUrl: process.env.NINE_ROUTER_BASE_URL,
      apiKey: process.env.NINE_ROUTER_API_KEY,
      model: process.env.NINE_ROUTER_ASSISTANT_MODEL,
      timeoutMs: process.env.NINE_ROUTER_ASSISTANT_TIMEOUT_MS,
    });
    const promptMessages = buildIntentMessages(
      message,
      {
        classLabel: ctx.classLabel,
        academicYearLabel: ctx.academicYearLabel,
        semester: ctx.semester,
        subjectName: ctx.subjectName,
        activeTpUrutan: ctx.activeGoal?.urutan ?? null,
        availableTps: ctx.goals.map((g) => g.urutan),
        studentCount: ctx.roster.length,
      },
      recentHistory,
    );
    const rawJson = await callOllamaJson({ ...env, messages: promptMessages, fetchImpl });
    const parsedIntent = parseAiIntent(rawJson);
    const safeIntent = enforceIntentGuardrails(message, parsedIntent);
    engineResult = executeAiIntent(ctx, safeIntent, message);
  } catch (err) {
    engineResult = { kind: 'error', reply: aiUserMessage(err) };
  }

  let proposalMeta: ChatMessageView['proposal'] | undefined;
  if (engineResult.kind === 'proposal') {
    const p = engineResult.proposal;
    let proposalId: string = randomUUID();
    let fallbackToken: string | undefined;

    if (persistenceOk) {
      const { data: propRow, error: propErr } = await supabase
        .from('ai_change_proposals')
        .insert({
          user_id: user.id,
          conversation_id: convId,
          class_id: p.classId,
          term_id: p.termId,
          class_subject_id: p.classSubjectId,
          learning_goal_id: p.goalId,
          instruction: message.slice(0, 500),
          items: p,
          status: 'pending',
        })
        .select('id')
        .single();

      if (propErr) {
        fallbackToken = signFallbackProposal({
          proposalId,
          userId: user.id,
          exp: Date.now() + 30 * 60 * 1000,
          payload: p,
        });
      } else if (propRow?.id) {
        proposalId = propRow.id as string;
      }
    } else {
      fallbackToken = signFallbackProposal({
        proposalId,
        userId: user.id,
        exp: Date.now() + 30 * 60 * 1000,
        payload: p,
      });
    }

    proposalMeta = {
      ...p,
      proposalId,
      status: 'pending',
      fallbackToken,
    };
  }

  const metadata: Record<string, unknown> = {
    kind: engineResult.kind,
    ...(engineResult.kind === 'answer' && engineResult.table ? { table: engineResult.table } : {}),
    ...(engineResult.kind === 'clarify' && engineResult.choices ? { choices: engineResult.choices } : {}),
    ...(proposalMeta ? { proposal: { ...proposalMeta, fallbackToken: undefined } } : {}),
  };

  let assistantMsgId: string = randomUUID();
  if (convId && persistenceOk) {
    const { data: insAst } = await supabase
      .from('ai_messages')
      .insert({
        conversation_id: convId,
        role: 'assistant',
        content: engineResult.reply,
        metadata,
      })
      .select('id')
      .single();
    if (insAst?.id) assistantMsgId = insAst.id as string;
    await supabase.from('ai_conversations').update({
      class_id: ctx.classId,
      term_id: ctx.termId,
      class_subject_id: ctx.classSubjectId,
    }).eq('id', convId);
  }

  return {
    conversationId: convId,
    context,
    userMessage: {
      id: userMsgId,
      role: 'user',
      content: message,
      createdAt: nowIso,
    },
    assistantMessage: {
      id: assistantMsgId,
      role: 'assistant',
      content: engineResult.reply,
      createdAt: new Date().toISOString(),
      kind: engineResult.kind,
      table: engineResult.kind === 'answer' ? engineResult.table : undefined,
      choices: engineResult.kind === 'clarify' ? engineResult.choices : undefined,
      proposal: proposalMeta,
    },
  };
}

export async function handleAiConfirm(opts: {
  supabase: SupabaseClient;
  user: User;
  proposalId: string;
  action: ConfirmAction;
  fallbackToken?: string;
}) {
  const { supabase, user, proposalId, action, fallbackToken } = opts;

  let stored: StoredProposal | null = null;
  let usingFallback = false;

  if (isUuid(proposalId)) {
    const { data: row, error } = await supabase
      .from('ai_change_proposals')
      .select('id,user_id,conversation_id,status,created_at,items')
      .eq('id', proposalId)
      .maybeSingle();

    if (error && isMissingTableError(error)) {
      usingFallback = true;
    } else if (row) {
      stored = {
        id: row.id as string,
        userId: row.user_id as string,
        conversationId: (row.conversation_id as string | null) ?? null,
        status: row.status as StoredProposal['status'],
        createdAt: row.created_at as string,
        payload: row.items as AiProposalPayload,
      };
    } else if (!fallbackToken) {
      return { ok: false as const, statusCode: 404, error: 'Pratinjau perubahan tidak ditemukan.' };
    } else {
      usingFallback = true;
    }
  } else {
    usingFallback = true;
  }

  if (usingFallback) {
    if (!fallbackToken) {
      return { ok: false as const, statusCode: 404, error: 'Pratinjau perubahan tidak ditemukan.' };
    }
    const verified = verifyFallbackProposal(fallbackToken, user.id, proposalId);
    if (!verified.ok) {
      return { ok: false as const, statusCode: 400, error: verified.error };
    }
    stored = {
      id: verified.record.proposalId,
      userId: verified.record.userId,
      conversationId: null,
      status: 'pending',
      createdAt: new Date(verified.record.exp - 30 * 60 * 1000).toISOString(),
      payload: verified.record.payload,
    };
  }

  const result = await executeProposalConfirmation({
    isAdmin: true, // sudah diperiksa oleh requireAdminUser sebelum memanggil fungsi ini
    userId: user.id,
    action,
    proposal: stored!,
    verifyGoalScope: async (goalId, classSubjectId, termId, classId) => {
      const { data: g } = await supabase
        .from('learning_goals')
        .select('id,class_subject_id,term_id,class_subjects(class_id,is_active)')
        .eq('id', goalId)
        .maybeSingle();
      const cs = g?.class_subjects as unknown as { class_id: string; is_active: boolean } | null;
      return Boolean(g && cs && cs.is_active && g.class_subject_id === classSubjectId && g.term_id === termId && cs.class_id === classId);
    },
    fetchActiveClassEnrollments: async (classId) => {
      const { data } = await supabase
        .from('enrollments')
        .select('id,students(is_active)')
        .eq('class_id', classId);
      const activeIds = new Set<string>();
      for (const e of (data ?? []) as unknown as { id: string; students: { is_active: boolean } | null }[]) {
        if (e.students?.is_active) activeIds.add(e.id);
      }
      return activeIds;
    },
    fetchCurrentScores: async (goalId, enrollmentIds) => {
      if (enrollmentIds.length === 0) return {};
      const { data } = await supabase
        .from('formative_scores')
        .select('enrollment_id,nilai')
        .eq('learning_goal_id', goalId)
        .in('enrollment_id', enrollmentIds);
      const map: Record<string, number> = {};
      for (const r of (data ?? []) as { enrollment_id: string; nilai: number | string }[]) {
        const n = Number(r.nilai);
        if (Number.isFinite(n)) map[r.enrollment_id] = n;
      }
      return map;
    },
    saveScore: (enrollmentId, goalId, raw) => saveScore(enrollmentId, goalId, raw),
    writeAudits: async (entries: AuditEntryInput[]) => {
      if (entries.length === 0) return;
      const rows = entries.map((e) => ({
        user_id: user.id,
        user_email: user.email ?? null,
        proposal_id: e.proposalId,
        enrollment_id: e.enrollmentId,
        student_name: e.studentName,
        class_subject_id: e.classSubjectId,
        subject_name: e.subjectName,
        learning_goal_id: e.learningGoalId,
        tp_urutan: e.tpUrutan,
        old_score: e.oldScore,
        new_score: e.newScore,
        source: 'AI Assistant',
      }));
      const { error } = await supabase.from('ai_score_audits').insert(rows);
      if (error && !isMissingTableError(error)) {
        console.error('Gagal menulis ai_score_audits:', error.message);
      }
    },
    updateProposalStatus: async (status, errorMsg) => {
      if (usingFallback) {
        if (status === 'applied' || status === 'cancelled') markFallbackUsed(proposalId);
        return;
      }
      await supabase
        .from('ai_change_proposals')
        .update({
          status,
          error_message: errorMsg ?? null,
          resolved_at: new Date().toISOString(),
        })
        .eq('id', proposalId);

      if (stored?.conversationId) {
        const text =
          status === 'applied'
            ? `Perubahan nilai pada ${stored.payload.subjectName} — TP ${stored.payload.tpUrutan} telah disimpan.`
            : status === 'cancelled'
              ? 'Perubahan nilai dibatalkan. Tidak ada data yang diubah.'
              : `Perubahan nilai gagal diterapkan: ${errorMsg ?? 'Kesalahan validasi'}`;
        await supabase.from('ai_messages').insert({
          conversation_id: stored.conversationId,
          role: 'assistant',
          content: text,
          metadata: { kind: status === 'failed' ? 'error' : 'answer' },
        });
      }
    },
  });

  if (result.ok && result.status === 'applied') {
    revalidatePath('/nilai');
    revalidatePath('/rekap');
  }
  return result;
}
