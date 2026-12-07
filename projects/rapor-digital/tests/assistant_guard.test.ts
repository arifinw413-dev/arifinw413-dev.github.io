import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  if (['node_modules', '.next', 'tests', '.git'].includes(n)) return [];
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const src = walk(join(ROOT, 'src'));
const read = (f: string) => readFileSync(f, 'utf8');
const rel = (f: string) => relative(ROOT, f);
/** Buang komentar: yang diperiksa adalah kode yang benar-benar berjalan, bukan penjelasan di komentar. */
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
const usesDatabase = (t: string) => /supabase|\.from\(\s*['"`]|\.rpc\(|\.insert\(|\.upsert\(|process\.env/.test(t);
const assistantLib = src.filter((f) => rel(f).startsWith('src/lib/assistant/') && !rel(f).startsWith('src/lib/assistant/server/'));
const assistantAll = src.filter((f) => /assistant|audit-ai/i.test(rel(f)));
const ocrFiles = src.filter((f) => rel(f).startsWith('src/lib/ocr/') || rel(f).startsWith('src/app/(app)/nilai/foto/') || /OcrReview|PhotoUpload/.test(rel(f)));

test('modul AI Assistant terpisah dari OCR: tidak saling mengimpor', () => {
  assert.ok(assistantAll.length >= 10 && ocrFiles.length >= 8);
  assert.deepEqual(assistantAll.filter((f) => /from ['"][^'"]*(\/ocr\/|nilai\/foto|OcrReview|PhotoUpload)/.test(read(f))).map(rel), []);
  assert.deepEqual(ocrFiles.filter((f) => /from ['"][^'"]*(\/assistant\/|AssistantWidget|\(app\)\/assistant)/.test(read(f))).map(rel), []);
});

test('konfigurasi OCR tidak disentuh dan tidak bocor ke asisten (dan sebaliknya)', () => {
  assert.deepEqual(assistantAll.filter((f) => /OLLAMA_OCR_MODEL/.test(code(f))).map(rel), []);
  assert.deepEqual(ocrFiles.filter((f) => /OLLAMA_ASSISTANT_/.test(code(f))).map(rel), []);
  // kontrol negatif: penjaga ini memang menangkap pemakaian kode, dan mengabaikan komentar
  assert.ok(/OLLAMA_OCR_MODEL/.test("const m = process.env.OLLAMA_OCR_MODEL;"));
  const stripped = "// OCR memakai OLLAMA_OCR_MODEL\nconst a = 1; /* OLLAMA_OCR_MODEL */".replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'\"`])\/\/[^\n]*/g, '$1');
  assert.ok(!/OLLAMA_OCR_MODEL/.test(stripped));
});

test('AI hanya penafsir: lapisan AI tidak punya akses database apa pun', () => {
  assert.deepEqual(assistantLib.filter((f) => usesDatabase(code(f))).map(rel), []);
  // kontrol negatif: pola ini menangkap akses database sungguhan, tetapi bukan Array.from
  assert.ok(usesDatabase("await supabase.from('formative_scores').select('*')"));
  assert.ok(usesDatabase("db.rpc('apply_assistant_plan')"));
  assert.ok(usesDatabase("process.env.SECRET"));
  assert.ok(!usesDatabase("Array.from({ length: 3 }, (_, i) => i)"));
  // dan modul yang berbicara dengan Ollama tidak mengimpor repo/database
  assert.doesNotMatch(read(join(ROOT, 'src/lib/assistant/ollama.ts')), /import[^;]*(repo|supabase|orchestrator)/);
});

test('perubahan nilai hanya lewat fungsi apply_assistant_plan: tidak ada tulis langsung ke nilai atau audit', () => {
  const writes = assistantAll.filter((f) => /\.\s*from\('(formative_scores|assistant_score_audit)'\)\s*\.(insert|upsert|update|delete)/.test(read(f))).map(rel);
  assert.deepEqual(writes, []);
  assert.match(read(join(ROOT, 'src/lib/assistant/server/repo.ts')), /rpc\('apply_assistant_plan'/);
  // audit hanya dibaca di aplikasi (halaman riwayat)
  const auditRefs = src.filter((f) => /assistant_score_audit/.test(read(f))).map(rel).sort();
  assert.deepEqual(auditRefs, ['src/app/(app)/audit-ai/page.tsx']);
  assert.match(read(join(ROOT, 'src/app/(app)/audit-ai/page.tsx')), /\.select\(/);
  assert.doesNotMatch(read(join(ROOT, 'src/app/(app)/audit-ai/page.tsx')), /\.(insert|update|delete|upsert)\(/);
});

test('tidak ada SQL rakitan dan tidak ada eksekusi dinamis di AI Assistant', () => {
  for (const f of assistantAll) {
    const t = read(f);
    assert.doesNotMatch(t, /\beval\(|new Function\(|\.sql\(|`\s*(select|insert|update|delete)\s/i, rel(f));
  }
});

test('semua titik masuk server action memeriksa admin; widget tidak memuat rahasia', () => {
  const actions = read(join(ROOT, 'src/app/(app)/assistant/actions.ts'));
  assert.ok(actions.trimStart().startsWith("'use server'"));
  assert.match(actions, /isAdmin: async/);
  assert.match(actions, /rpc\('is_admin'\)/);
  const orchestrator = read(join(ROOT, 'src/lib/assistant/orchestrator.ts'));
  // processMessage, processChoice, applyPlan, cancelPlan: masing-masing memeriksa isAdmin sebelum bekerja
  assert.equal((orchestrator.match(/await deps\.isAdmin\(\)/g) ?? []).length, 4);
  const widget = read(join(ROOT, 'src/components/assistant/AssistantWidget.tsx'));
  assert.doesNotMatch(widget, /OLLAMA|process\.env|NEXT_PUBLIC|11434/);
});

test('.env.example memuat konfigurasi asisten tanpa NEXT_PUBLIC dan tanpa rahasia', () => {
  const env = read(join(ROOT, '.env.example'));
  assert.match(env, /^OLLAMA_ASSISTANT_MODEL=qwen3\.5:4b$/m);
  assert.match(env, /^OLLAMA_ASSISTANT_THINK=false$/m);
  assert.match(env, /^OLLAMA_ASSISTANT_TIMEOUT_MS=120000$/m);
  assert.doesNotMatch(env, /NEXT_PUBLIC_[A-Z_]*(OLLAMA|ASSISTANT)/);
  assert.match(env, /^OLLAMA_OCR_MODEL=qwen3\.5:4b$/m); // konfigurasi OCR tetap
});
