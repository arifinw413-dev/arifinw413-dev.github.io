'use server';

import { createClient } from '@/lib/supabase/server';
import { applyPlan, cancelPlan, processChoice, processMessage, type AssistantDeps } from '@/lib/assistant/orchestrator.ts';
import { assistantUserMessage, interpretWithOllama, readAssistantEnv } from '@/lib/assistant/ollama.ts';
import { sanitizeContext, sanitizeDraft, sanitizeOptions, sanitizePatch } from '@/lib/assistant/sanitize.ts';
import { createRepo } from '@/lib/assistant/server/repo';
import { isUuid } from '@/lib/scores/parse.ts';
import type { AssistantReply, ContextIds } from '@/lib/assistant/types.ts';

export type PlanStatus = 'pending' | 'applied' | 'cancelled' | 'expired' | 'failed';
export type HistoryItem = { id: string; role: 'user' | 'assistant'; text: string; reply?: AssistantReply };
export type HistoryResult = { items: HistoryItem[]; planStatus: Record<string, PlanStatus> };
export type ApplyOutcome = { ok: boolean; text: string; changed?: number };

const fail = (text: string): AssistantReply => ({ kind: 'error', text });
const GENERIC = 'AI Assistant mengalami kesalahan. Coba lagi.';

async function setup() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const deps: AssistantDeps = {
    isAdmin: async () => {
      if (!user) return false;
      const { data } = await supabase.rpc('is_admin');
      return data === true;
    },
    // Konfigurasi 9Router hanya dibaca di sini (server). OCR memakai NINE_ROUTER_OCR_MODEL; asisten punya model sendiri.
    interpret: (message) => interpretWithOllama(readAssistantEnv({
      baseUrl: process.env.NINE_ROUTER_BASE_URL,
      apiKey: process.env.NINE_ROUTER_API_KEY,
      model: process.env.NINE_ROUTER_ASSISTANT_MODEL,
      think: process.env.NINE_ROUTER_ASSISTANT_THINK,
      timeoutMs: process.env.NINE_ROUTER_ASSISTANT_TIMEOUT_MS,
    }), message),
    repo: createRepo(supabase),
  };
  return { supabase, user, deps };
}

/** Riwayat disimpan sewajarnya; kegagalan menyimpan tidak boleh mengganggu jawaban. */
async function remember(supabase: Awaited<ReturnType<typeof createClient>>, userText: string | null, reply: AssistantReply | { kind: 'text'; text: string }, context: ContextIds) {
  try {
    const rows = [
      ...(userText ? [{ role: 'user', content: userText.slice(0, 4000), context }] : []),
      { role: 'assistant', content: reply.text.slice(0, 4000), payload: reply, context },
    ];
    await supabase.from('assistant_messages').insert(rows);
  } catch (e) { console.error('Gagal menyimpan riwayat AI Assistant:', e); }
}

export async function sendAssistantMessage(input: unknown): Promise<AssistantReply> {
  try {
    const i = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
    if (typeof i.message !== 'string') return fail('Pesan tidak valid.');
    const context = sanitizeContext(i.context);
    const pendingRaw = (typeof i.pending === 'object' && i.pending !== null ? i.pending : null) as Record<string, unknown> | null;
    const draft = pendingRaw ? sanitizeDraft(pendingRaw.draft) : null;
    const options = pendingRaw ? sanitizeOptions(pendingRaw.options) : [];
    const { supabase, deps } = await setup();
    const reply = await processMessage(deps, { message: i.message, context, pending: draft && options.length ? { draft, options } : null });
    if (reply.kind !== 'error' || i.message.trim()) await remember(supabase, i.message.trim() ? i.message : null, reply, context);
    return reply;
  } catch (e) {
    console.error('sendAssistantMessage full error:', e);
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    return fail(e instanceof Error && e.name === 'AssistantError' ? assistantUserMessage(e) : `Error: ${msg}`);
  }
}

export async function chooseAssistantOption(input: unknown): Promise<AssistantReply> {
  try {
    const i = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
    const draft = sanitizeDraft(i.draft);
    const patch = sanitizePatch(i.patch);
    if (!draft || !patch) return fail('Pilihan tidak valid.');
    const label = typeof i.label === 'string' ? i.label.slice(0, 120) : 'Pilihan';
    const { supabase, deps } = await setup();
    const reply = await processChoice(deps, { draft, patch });
    await remember(supabase, label, reply, draft.context);
    return reply;
  } catch (e) {
    console.error('chooseAssistantOption:', e);
    return fail(GENERIC);
  }
}

export async function applyAssistantPlan(planId: unknown): Promise<ApplyOutcome> {
  try {
    if (!isUuid(planId)) return { ok: false, text: 'Rencana tidak valid.' };
    const { supabase, deps } = await setup();
    const out = await applyPlan(deps, planId);
    await remember(supabase, null, { kind: 'text', text: out.text }, {});
    return out;
  } catch (e) {
    console.error('applyAssistantPlan:', e);
    return { ok: false, text: 'Perubahan gagal diterapkan dan tidak ada nilai yang berubah.' };
  }
}

export async function cancelAssistantPlan(planId: unknown): Promise<ApplyOutcome> {
  try {
    if (!isUuid(planId)) return { ok: false, text: 'Rencana tidak valid.' };
    const { supabase, deps } = await setup();
    const out = await cancelPlan(deps, planId);
    await remember(supabase, null, { kind: 'text', text: out.text }, {});
    return out;
  } catch (e) {
    console.error('cancelAssistantPlan:', e);
    return { ok: false, text: 'Pembatalan gagal. Coba lagi.' };
  }
}

export async function loadAssistantHistory(): Promise<HistoryResult> {
  try {
    const { supabase, deps } = await setup();
    if (!(await deps.isAdmin())) return { items: [], planStatus: {} };
    const { data } = await supabase.from('assistant_messages').select('id,role,content,payload,created_at').order('created_at', { ascending: false }).limit(60);
    const items: HistoryItem[] = ((data ?? []) as { id: string; role: 'user' | 'assistant'; content: string; payload: AssistantReply | null }[]).reverse()
      .map((m) => ({ id: m.id, role: m.role, text: m.content, reply: m.role === 'assistant' && m.payload ? m.payload : undefined }));
    const planIds = items.flatMap((m) => (m.reply?.kind === 'preview' ? [m.reply.planId] : [])).filter(isUuid);
    const planStatus: Record<string, PlanStatus> = {};
    if (planIds.length > 0) {
      const { data: plans } = await supabase.from('assistant_plans').select('id,status,expires_at').in('id', planIds);
      for (const p of (plans ?? []) as { id: string; status: PlanStatus; expires_at: string }[]) {
        planStatus[p.id] = p.status === 'pending' && new Date(p.expires_at).getTime() < Date.now() ? 'expired' : p.status;
      }
    }
    return { items, planStatus };
  } catch (e) {
    console.error('loadAssistantHistory:', e);
    return { items: [], planStatus: {} };
  }
}

export async function clearAssistantHistory(): Promise<{ ok: boolean }> {
  try {
    const { supabase, deps } = await setup();
    if (!(await deps.isAdmin())) return { ok: false };
    const { error } = await supabase.from('assistant_messages').delete().not('id', 'is', null); // RLS membatasi pada milik sendiri
    return { ok: !error };
  } catch { return { ok: false }; }
}
