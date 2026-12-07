// Menyaring masukan dari browser. Server action menerima apa saja; semua bentuk dicek di sini sebelum dipakai.
import { isUuid } from '../scores/parse.ts';
import type { ChoicePatch, ClarifyOption, ContextIds, Draft } from './types.ts';

const obj = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

export function sanitizeContext(raw: unknown): ContextIds {
  const o = obj(raw) ?? {};
  const pick = (k: string) => (isUuid(o[k]) ? (o[k] as string) : undefined);
  return { classId: pick('classId'), termId: pick('termId'), classSubjectId: pick('classSubjectId'), goalId: pick('goalId') };
}

export function sanitizePatch(raw: unknown): ChoicePatch | null {
  const o = obj(raw);
  if (!o) return null;
  if (typeof o.tp === 'number' && Number.isInteger(o.tp) && o.tp >= 1 && o.tp <= 99) return { tp: o.tp };
  if (isUuid(o.subjectId)) return { subjectId: o.subjectId };
  if (typeof o.name === 'string' && o.name.length > 0 && o.name.length <= 80 && isUuid(o.studentId)) return { name: o.name, studentId: o.studentId };
  return null;
}

export function sanitizeDraft(raw: unknown): Draft | null {
  const o = obj(raw);
  if (!o || typeof o.message !== 'string' || o.message.length === 0 || o.message.length > 500) return null;
  if (JSON.stringify(o.rawIntent ?? null).length > 6000) return null;
  const r = obj(o.resolutions) ?? {};
  const names: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(r.names) ?? {})) if (k.length <= 80 && isUuid(v)) names[k] = v;
  const tp = typeof r.tp === 'number' && Number.isInteger(r.tp) && r.tp >= 1 && r.tp <= 99 ? r.tp : undefined;
  return { message: o.message, rawIntent: o.rawIntent ?? null, context: sanitizeContext(o.context), resolutions: { names, tp, subjectId: isUuid(r.subjectId) ? r.subjectId : undefined } };
}

export function sanitizeOptions(raw: unknown): ClarifyOption[] {
  if (!Array.isArray(raw)) return [];
  const out: ClarifyOption[] = [];
  for (const it of raw.slice(0, 12)) {
    const o = obj(it);
    const patch = o ? sanitizePatch(o.patch) : null;
    if (o && patch && typeof o.label === 'string' && o.label.length <= 160) out.push({ label: o.label, patch });
  }
  return out;
}
