import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AssistantError, DEFAULT_ASSISTANT_MODEL, INTENT_SCHEMA, SYSTEM_PROMPT, assistantUserMessage, buildChatRequest, extractJsonObject, interpretWithOllama, readAssistantEnv, type AssistantErrorCode } from '../src/lib/assistant/ollama.ts';
import { sanitizeContext, sanitizeDraft, sanitizeOptions, sanitizePatch } from '../src/lib/assistant/sanitize.ts';

const U1 = '3f2b8c1e-5a4d-4e8f-9b7a-1c2d3e4f5a6b';
const U2 = '4a1b2c3d-1111-4222-8333-444455556666';
const ENV = readAssistantEnv({ apiKey: 'test-key-9router' });
const GOOD = { action: 'query', query: 'average', tp: null, subject: null, all_students: false, names: [], value: null, delta: null, threshold: null, assignments: [] };
const ok = (content: string) => new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] }), { status: 200 });
const err = (status: number, error: string) => new Response(JSON.stringify({ error: { message: error } }), { status });
const code = async (f: typeof fetch, env = ENV) => { try { await interpretWithOllama(env, 'Berapa rata-rata?', f); return 'tidak error'; } catch (e) { return (e as AssistantError).code; } };

test('readAssistantEnv: bawaan, penggantian, dan penolakan', () => {
  assert.deepEqual(readAssistantEnv({ apiKey: 'k1' }), { baseUrl: 'http://localhost:20128/v1', apiKey: 'k1', model: 'if/gemini-2.5-flash', think: 'false', timeoutMs: 120_000 });
  assert.equal(DEFAULT_ASSISTANT_MODEL, 'if/gemini-2.5-flash');
  assert.deepEqual(readAssistantEnv({ baseUrl: 'http://localhost:20128/v1/', apiKey: 'k2', model: 'cc/claude-sonnet-4', think: 'DEFAULT', timeoutMs: '30000' }),
    { baseUrl: 'http://localhost:20128/v1', apiKey: 'k2', model: 'cc/claude-sonnet-4', think: 'default', timeoutMs: 30_000 });
  const bad = (raw: object) => { try { readAssistantEnv(raw); return ''; } catch (e) { assert.equal((e as AssistantError).code, 'config'); return (e as Error).message; } };
  assert.match(bad({}), /NINE_ROUTER_API_KEY/);
  assert.match(bad({ apiKey: 'k1', baseUrl: 'ftp://x' }), /http atau https/);
  assert.match(bad({ apiKey: 'k1', baseUrl: 'bukan url' }), /URL yang valid/);
  assert.match(bad({ apiKey: 'k1', baseUrl: 'http://user:pass@host:20128/v1' }), /kata sandi/);
  assert.match(bad({ apiKey: 'k1', model: 'model aneh!' }), /NINE_ROUTER_ASSISTANT_MODEL/);
  assert.match(bad({ apiKey: 'k1', think: 'mungkin' }), /NINE_ROUTER_ASSISTANT_THINK/);
  assert.match(bad({ apiKey: 'k1', timeoutMs: '10' }), /TIMEOUT/);
  assert.match(bad({ apiKey: 'k1', timeoutMs: 'abc' }), /TIMEOUT/);
});

test('permintaan: format json_object, tanpa gambar, hanya kalimat pengguna (tanpa data siswa)', () => {
  const r = buildChatRequest(ENV, 'Berapa rata-rata kelas?');
  assert.equal(r.model, 'if/gemini-2.5-flash');
  assert.equal(r.stream, false);
  assert.deepEqual(r.response_format, { type: 'json_object' });
  assert.deepEqual(r.messages.map((m) => m.role), ['system', 'user']);
  assert.equal(r.messages[1].content, 'Berapa rata-rata kelas?');
  assert.ok(!JSON.stringify(r).includes('images'));
  assert.equal(r.temperature, 0);
  assert.ok(r.max_tokens >= 2048);
  assert.ok(INTENT_SCHEMA.required.length === 10 && INTENT_SCHEMA.properties.action.enum.includes('unsupported'));
  assert.ok(SYSTEM_PROMPT.includes('Never invent'));
});

test('think: true menaikkan batas token; flag fallback JSON', () => {
  const t = buildChatRequest({ ...ENV, think: 'true' }, 'x');
  assert.ok(t.max_tokens >= 2048);
  assert.deepEqual(buildChatRequest(ENV, 'x', { plainJson: true }).response_format, { type: 'json_object' });
  assert.ok(!('response_format' in buildChatRequest(ENV, 'x', { dropFormat: true })));
  assert.match(buildChatRequest(ENV, 'x', { strict: true }).messages[1].content, /ONLY the JSON/);
});

test('extractJsonObject: polos, berpagar, diapit teks; rusak ditolak', () => {
  assert.deepEqual(extractJsonObject('{"a":1}'), { a: 1 });
  assert.deepEqual(extractJsonObject('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJsonObject('Hasil: {"a":{"b":2}} selesai'), { a: { b: 2 } });
  for (const bad of ['', 'tanpa json', '{"a":', '{a:1}']) assert.throws(() => extractJsonObject(bad), AssistantError);
});

test('interpretWithOllama: berhasil; alamat, metode, API key, dan isi permintaan benar', async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const f: typeof fetch = async (url, init) => { seen = { url: String(url), init: init! }; return ok(JSON.stringify(GOOD)); };
  assert.deepEqual(await interpretWithOllama(ENV, 'Berapa rata-rata?', f), GOOD);
  assert.equal(seen!.url, 'http://localhost:20128/v1/chat/completions');
  assert.equal(seen!.init.method, 'POST');
  assert.equal((seen!.init.headers as Record<string, string>).authorization, 'Bearer test-key-9router');
  assert.equal(JSON.parse(seen!.init.body as string).messages[1].content, 'Berapa rata-rata?');
});

test('interpretWithOllama: balasan berpagar ```json dan tag <think> diterima', async () => {
  assert.deepEqual(await interpretWithOllama(ENV, 'x', async () => ok('```json\n' + JSON.stringify(GOOD) + '\n```')), GOOD);
  const thinking = async () => ok('<think>Hmm, pengguna bertanya...</think>\n' + JSON.stringify(GOOD));
  assert.deepEqual(await interpretWithOllama(ENV, 'x', thinking), GOOD);
});

test('interpretWithOllama: JSON rusak diulang SEKALI dengan pengingat tegas', async () => {
  const bodies: string[] = [];
  let n = 0;
  const f: typeof fetch = async (_u, init) => { bodies.push(init!.body as string); return ok(n++ === 0 ? 'maaf saya tidak mengerti' : JSON.stringify(GOOD)); };
  assert.deepEqual(await interpretWithOllama(ENV, 'x', f), GOOD);
  assert.equal(bodies.length, 2);
  assert.ok(!bodies[0].includes('ONLY the JSON object') && bodies[1].includes('ONLY the JSON object'));
  assert.equal(await code(async () => ok('tetap bukan json')), 'invalid');
});

test('interpretWithOllama: model tanpa dukungan json_object diturunkan ke tanpa format', async () => {
  const sent: Record<string, unknown>[] = [];
  const f: typeof fetch = async (_u, init) => {
    const b = JSON.parse(init!.body as string); sent.push(b);
    const fmt = (b.response_format as { type?: string } | undefined)?.type;
    if (fmt === 'json_object') return err(400, 'response_format json_object not supported');
    return ok(JSON.stringify(GOOD));
  };
  assert.deepEqual(await interpretWithOllama(ENV, 'x', f), GOOD);
  assert.deepEqual(sent.map((b) => (b.response_format as { type?: string } | undefined)?.type ?? null), ['json_object', null]);
});

test('interpretWithOllama: pemetaan galat (auth, model tidak ada, 400, 5xx, jaringan, waktu habis, kosong)', async () => {
  assert.equal(await code(async () => err(401, 'invalid key')), 'auth');
  assert.equal(await code(async () => err(404, "model 'x' not found")), 'model_missing');
  assert.equal(await code(async () => err(400, 'bad things')), 'bad_request');
  assert.equal(await code(async () => err(500, 'internal')), 'unavailable');
  assert.equal(await code(async () => err(503, 'busy')), 'unavailable');
  assert.equal(await code(async () => { throw new TypeError('fetch failed'); }), 'network');
  assert.equal(await code(async () => ok('   ')), 'no_result');
  assert.equal(await code(async () => new Response('bukan json', { status: 200 })), 'invalid');
  assert.equal(await code(async () => new Response(JSON.stringify({ error: 'x' }), { status: 200 })), 'invalid');
  const slow: typeof fetch = (_u, init) => new Promise((_res, rej) => init!.signal!.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' }))));
  assert.equal(await code(slow, { ...ENV, timeoutMs: 20 }), 'timeout');
});

test('pesan pengguna: Indonesia, menyebut tindakan perbaikan, tidak membocorkan rincian internal', () => {
  const codes: AssistantErrorCode[] = ['config', 'auth', 'network', 'timeout', 'model_missing', 'unavailable', 'bad_request', 'no_result', 'invalid'];
  for (const c of codes) {
    const m = assistantUserMessage(new AssistantError(c, 'RINCIAN-INTERNAL http://10.0.0.5'));
    assert.ok(m.length > 15);
    if (c !== 'config') assert.ok(!m.includes('RINCIAN-INTERNAL') && !m.includes('10.0.0.5'), c);
  }
  assert.match(assistantUserMessage(new AssistantError('model_missing', '')), /NINE_ROUTER_ASSISTANT_MODEL/);
  assert.match(assistantUserMessage(new AssistantError('network', '')), /9Router aktif/);
  assert.match(assistantUserMessage(new Error('x')), /kesalahan/);
});

test('sanitize: konteks, pilihan, draf, dan opsi dari browser disaring', () => {
  assert.deepEqual(sanitizeContext({ classId: U1, termId: 'x', classSubjectId: U2, goalId: 5, extra: 1 }), { classId: U1, termId: undefined, classSubjectId: U2, goalId: undefined });
  assert.deepEqual(sanitizeContext(null), { classId: undefined, termId: undefined, classSubjectId: undefined, goalId: undefined });
  assert.deepEqual(sanitizePatch({ tp: 3 }), { tp: 3 });
  assert.equal(sanitizePatch({ tp: 0 }), null); assert.equal(sanitizePatch({ tp: 1.5 }), null); assert.equal(sanitizePatch({ tp: 100 }), null);
  assert.deepEqual(sanitizePatch({ subjectId: U1 }), { subjectId: U1 });
  assert.equal(sanitizePatch({ subjectId: "1'; drop table" }), null);
  assert.deepEqual(sanitizePatch({ name: 'Siti', studentId: U2 }), { name: 'Siti', studentId: U2 });
  assert.equal(sanitizePatch({ name: 'Siti', studentId: 'bukan-uuid' }), null);
  assert.equal(sanitizePatch('x'), null);

  const d = sanitizeDraft({ message: 'Ubah nilai Alya menjadi 90', rawIntent: { action: 'set_scores' }, context: { classId: U1 }, resolutions: { names: { Alya: U2, Bad: 'x' }, tp: 2, subjectId: 'x' } });
  assert.deepEqual(d, { message: 'Ubah nilai Alya menjadi 90', rawIntent: { action: 'set_scores' }, context: { classId: U1, termId: undefined, classSubjectId: undefined, goalId: undefined }, resolutions: { names: { Alya: U2 }, tp: 2, subjectId: undefined } });
  assert.equal(sanitizeDraft({ message: '', rawIntent: {} }), null);
  assert.equal(sanitizeDraft({ message: 'x'.repeat(501), rawIntent: {} }), null);
  assert.equal(sanitizeDraft({ message: 'x', rawIntent: { big: 'y'.repeat(7000) } }), null);
  assert.equal(sanitizeDraft('x'), null);

  assert.deepEqual(sanitizeOptions([{ label: 'TP 1', patch: { tp: 1 } }, { label: 'rusak', patch: { tp: 'a' } }, 'x']), [{ label: 'TP 1', patch: { tp: 1 } }]);
  assert.equal(sanitizeOptions(Array.from({ length: 40 }, () => ({ label: 'TP', patch: { tp: 1 } }))).length, 12);
  assert.deepEqual(sanitizeOptions('x'), []);
});
