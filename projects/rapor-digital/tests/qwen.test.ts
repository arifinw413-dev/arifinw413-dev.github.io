import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROMPT, buildQwenRequest, extractJson, parseQwenResult, readQwenEnv, readScoreSheet, DEFAULT_QWEN_MODEL } from '../src/lib/ocr/qwen.ts';
import { VisionError, visionUserMessage } from '../src/lib/ocr/vision.ts';

const ENV = { baseUrl: 'http://localhost:20128/v1', apiKey: 'test-key-9router', model: 'if/gemini-2.5-flash' };
const GOOD = '{"kolom_nilai":1,"data":[{"nama_siswa":"HUJAENI","nilai":"85","tujuan_pembelajaran":null}]}';
const reply = (content: string, extra: object = {}) => new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content }, ...extra }] }), { status: 200 });

test('konfigurasi default dan model 9Router', () => {
  assert.deepEqual(readQwenEnv({ apiKey: 'test-key-9router' }), ENV);
  assert.equal(DEFAULT_QWEN_MODEL, 'if/gemini-2.5-flash');
  assert.deepEqual(readQwenEnv({ baseUrl: 'http://localhost:20128/v1/', apiKey: 'k1', model: '' }), { baseUrl: 'http://localhost:20128/v1', apiKey: 'k1', model: 'if/gemini-2.5-flash' });
  assert.throws(() => readQwenEnv({}), VisionError); // apiKey kosong ditolak
  assert.throws(() => readQwenEnv({ baseUrl: 'ftp://localhost:20128/v1', apiKey: 'k1' }), VisionError);
  assert.throws(() => readQwenEnv({ apiKey: 'k1', model: 'model dengan spasi' }), VisionError);
});

test('permintaan memakai endpoint 9Router /chat/completions, gambar data URL base64, dan API key Bearer', async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const fetchImpl: typeof fetch = async (url, init) => { seen = { url: String(url), init: init! }; return reply(GOOD); };
  const req = buildQwenRequest(ENV.model, 'image/jpeg', 'QUJD');
  assert.equal(req.messages[0].content[1].image_url.url, 'data:image/jpeg;base64,QUJD');
  assert.deepEqual(req.response_format, { type: 'json_object' });
  await readScoreSheet({ ...ENV, mediaType: 'image/jpeg', base64: 'QUJD', fetchImpl });
  assert.equal(seen!.url, 'http://localhost:20128/v1/chat/completions');
  assert.equal(seen!.init.method, 'POST');
  const headers = seen!.init.headers as Record<string, string>;
  assert.equal(headers.authorization, 'Bearer test-key-9router');
  const body = JSON.parse(seen!.init.body as string);
  assert.equal(body.model, 'if/gemini-2.5-flash');
  assert.equal(body.messages[0].content[1].image_url.url, 'data:image/jpeg;base64,QUJD');
});

test('hasil JSON dibaca dan dinormalisasi', () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  const r = parseQwenResult({ kolom_nilai: 1, data: [
    { nama_siswa: 'Nama Siswa', nilai: 'Nilai' },
    { nama_siswa: '1. HUJAENI', nilai: 85 },
    { nama_siswa: 'Siti Khuriah', nilai: '78,5' },
  ] });
  assert.deepEqual(r.rows.map(x => [x.name, x.scoreText]), [['HUJAENI', '85'], ['Siti Khuriah', '78,5']]);
});

test('Vision error 9Router diterjemahkan aman', async () => {
  const f: typeof fetch = async () => new Response(JSON.stringify({ error: 'model not found' }), { status: 404 });
  await assert.rejects(() => readScoreSheet({ ...ENV, mediaType: 'image/jpeg', base64: 'QUJD', fetchImpl: f }), (e: unknown) => e instanceof VisionError && e.code === 'model_missing');
  assert.match(visionUserMessage(new VisionError('network', 'secret')), /9Router/);
  assert.match(visionUserMessage(new VisionError('auth', 'secret')), /API Key 9Router/);
  assert.match(visionUserMessage(new VisionError('vision_unsupported', '')), /tidak mendukung input gambar/);
});

test('timeout ditangani', async () => {
  const slow: typeof fetch = (_u, init) => new Promise((_res, rej) => init!.signal!.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' }))));
  await assert.rejects(() => readScoreSheet({ ...ENV, mediaType: 'image/jpeg', base64: 'QUJD', fetchImpl: slow, timeoutMs: 10 }), (e: unknown) => e instanceof VisionError && e.code === 'timeout');
});
