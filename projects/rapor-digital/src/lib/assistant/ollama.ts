// Jembatan AI Assistant ke Ollama lokal (server saja). Sengaja terpisah dari modul OCR: tidak mengimpor
// src/lib/ocr dan tidak mengubah konfigurasi OCR (OLLAMA_OCR_MODEL). Berbagi OLLAMA_BASE_URL (alamat server
// Ollama yang sama) tetapi memakai model dan batas waktu sendiri.
//
// Catatan penting tentang model "berpikir" (mis. Qwen3.5): perilaku `format` (JSON terstruktur) bergantung
// pada versi Ollama dan setelan `think`; ada laporan format diabaikan pada kombinasi tertentu. Karena itu
// keluaran TIDAK dipercaya: selalu diurai dan divalidasi ketat (intent.ts), dengan satu kali ulang bila rusak.

export type AssistantErrorCode = 'config' | 'auth' | 'network' | 'timeout' | 'model_missing' | 'unavailable' | 'bad_request' | 'no_result' | 'invalid';
export class AssistantError extends Error {
  code: AssistantErrorCode;
  constructor(code: AssistantErrorCode, message: string) { super(message); this.code = code; this.name = 'AssistantError'; }
}

export function assistantUserMessage(e: unknown): string {
  if (!(e instanceof AssistantError)) return 'AI Assistant mengalami kesalahan. Coba lagi.';
  switch (e.code) {
    case 'config': return e.message;
    case 'auth': return 'API Key 9Router tidak valid atau belum diisi. Periksa NINE_ROUTER_API_KEY di .env.local.';
    case 'network': return 'Tidak dapat menghubungi 9Router. Pastikan 9Router aktif dan NINE_ROUTER_BASE_URL benar.';
    case 'timeout': return 'AI terlalu lama menjawab. Tunggu sebentar lalu coba lagi, atau perpendek perintah.';
    case 'model_missing': return 'Model AI Assistant tidak ditemukan di 9Router. Periksa NINE_ROUTER_ASSISTANT_MODEL di .env.local.';
    case 'unavailable': return '9Router gagal memproses permintaan. Coba lagi.';
    case 'bad_request': return '9Router menolak permintaan. Periksa model dan konfigurasi.';
    case 'no_result': return 'AI tidak memberi jawaban. Coba ulangi perintah.';
    case 'invalid': return 'AI memberi jawaban yang tidak bisa dipakai. Coba tulis perintah dengan kalimat lain yang lebih jelas.';
  }
}

export type AssistantEnv = { baseUrl: string; apiKey: string; model: string; think: 'false' | 'true' | 'default'; timeoutMs: number };
export const DEFAULT_ASSISTANT_BASE_URL = 'http://localhost:20128/v1';
export const DEFAULT_ASSISTANT_MODEL = 'if/gemini-2.5-flash';

export function readAssistantEnv(raw: { baseUrl?: string; apiKey?: string; model?: string; think?: string; timeoutMs?: string }): AssistantEnv {
  const baseUrl = (raw.baseUrl ?? process.env.NINE_ROUTER_BASE_URL ?? process.env.ASSISTANT_BASE_URL ?? '').trim().replace(/\/+$/, '') || DEFAULT_ASSISTANT_BASE_URL;
  const apiKey = (raw.apiKey ?? process.env.NINE_ROUTER_API_KEY ?? process.env.ASSISTANT_API_KEY ?? '').trim();
  const model = (raw.model ?? process.env.NINE_ROUTER_ASSISTANT_MODEL ?? process.env.ASSISTANT_MODEL ?? '').trim() || DEFAULT_ASSISTANT_MODEL;
  const thinkRaw = (raw.think ?? '').trim().toLowerCase();
  const problems: string[] = [];
  try {
    const u = new URL(baseUrl);
    if (!['http:', 'https:'].includes(u.protocol)) problems.push('NINE_ROUTER_BASE_URL harus menggunakan http atau https');
    if (u.username || u.password) problems.push('NINE_ROUTER_BASE_URL tidak boleh berisi nama pengguna atau kata sandi');
  } catch { problems.push('NINE_ROUTER_BASE_URL bukan alamat URL yang valid'); }
  if (!apiKey || /^<.*>$/.test(apiKey) || /\s/.test(apiKey)) {
    problems.push('NINE_ROUTER_API_KEY belum diisi atau tidak valid');
  }
  if (!/^[A-Za-z0-9._:/-]+$/.test(model)) problems.push('NINE_ROUTER_ASSISTANT_MODEL tidak valid');
  let think: AssistantEnv['think'] = 'false';
  if (thinkRaw === '' || thinkRaw === 'false') think = 'false';
  else if (thinkRaw === 'true') think = 'true';
  else if (thinkRaw === 'default' || thinkRaw === 'omit') think = 'default';
  else problems.push('NINE_ROUTER_ASSISTANT_THINK harus false, true, atau default');
  let timeoutMs = 120_000;
  if ((raw.timeoutMs ?? '').trim() !== '') {
    const n = Number(raw.timeoutMs);
    if (!Number.isInteger(n) || n < 5_000 || n > 600_000) problems.push('NINE_ROUTER_ASSISTANT_TIMEOUT_MS harus bilangan bulat 5000 sampai 600000');
    else timeoutMs = n;
  }
  if (problems.length > 0) {
    throw new AssistantError('config', `Konfigurasi AI Assistant belum benar:\n- ${problems.join('\n- ')}\n\nPerbaikan: periksa .env.local lalu mulai ulang server.`);
  }
  return { baseUrl, apiKey, model, think, timeoutMs };
}

export const SYSTEM_PROMPT = `You are a parser. Convert ONE Indonesian command from a primary-school teacher about student grades into a single JSON object. Output the JSON object only, with no explanation.

Fields:
- action: "set_scores" = change score(s) to a given number; "adjust_scores" = add or subtract points; "query" = show, list, ask or calculate something; "unsupported" = anything else (deleting scores, adding students, changing final grades, chit-chat).
- query: only when action is "query": "below" (scores under a number), "above" (scores over a number), "highest", "lowest", "average", "student" (scores of named students), "recap_tp" (summary per TP). Otherwise null.
- tp: the TP number ONLY if the user wrote it (e.g. "TP 2" -> 2). Otherwise null.
- subject: the subject name ONLY if the user wrote it. Otherwise null.
- all_students: true only if the user means every student ("semua siswa", "seluruh siswa").
- names: student names exactly as the user wrote them. Never invent names.
- value: the new score for set_scores when ONE number applies to all named students or to all students. Otherwise null.
- assignments: for set_scores with a different number per student: [{"name": "...", "value": 85}]. Otherwise [].
- delta: for adjust_scores: positive to add points, negative to subtract points. Otherwise null.
- threshold: for query below/above. Otherwise null.
Never invent numbers, names or TP numbers. Use null for anything the user did not write.

Examples:
"Ubah nilai Aditya menjadi 85 dan Alya menjadi 90 pada TP 1" -> {"action":"set_scores","query":null,"tp":1,"subject":null,"all_students":false,"names":[],"value":null,"delta":null,"threshold":null,"assignments":[{"name":"Aditya","value":85},{"name":"Alya","value":90}]}
"Ubah nilai Alya dan Bima menjadi 90" -> {"action":"set_scores","query":null,"tp":null,"subject":null,"all_students":false,"names":["Alya","Bima"],"value":90,"delta":null,"threshold":null,"assignments":[]}
"Naikkan nilai semua siswa sebesar 5 poin pada TP 2" -> {"action":"adjust_scores","query":null,"tp":2,"subject":null,"all_students":true,"names":[],"value":null,"delta":5,"threshold":null,"assignments":[]}
"Kurangi nilai Budi 3 poin" -> {"action":"adjust_scores","query":null,"tp":null,"subject":null,"all_students":false,"names":["Budi"],"value":null,"delta":-3,"threshold":null,"assignments":[]}
"Tampilkan siswa yang nilainya di bawah 75" -> {"action":"query","query":"below","tp":null,"subject":null,"all_students":false,"names":[],"value":null,"delta":null,"threshold":75,"assignments":[]}
"Siapa nilai tertinggi di Matematika?" -> {"action":"query","query":"highest","tp":null,"subject":"Matematika","all_students":false,"names":[],"value":null,"delta":null,"threshold":null,"assignments":[]}
"Berapa rata-rata kelas pada TP 3?" -> {"action":"query","query":"average","tp":3,"subject":null,"all_students":false,"names":[],"value":null,"delta":null,"threshold":null,"assignments":[]}
"Hapus semua nilai" -> {"action":"unsupported","query":null,"tp":null,"subject":null,"all_students":false,"names":[],"value":null,"delta":null,"threshold":null,"assignments":[]}`;

const NULLABLE = (t: string) => ({ type: [t, 'null'] });
export const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['set_scores', 'adjust_scores', 'query', 'unsupported'] },
    query: NULLABLE('string'),
    tp: NULLABLE('integer'),
    subject: NULLABLE('string'),
    all_students: { type: 'boolean' },
    names: { type: 'array', items: { type: 'string' } },
    value: NULLABLE('number'),
    delta: NULLABLE('number'),
    threshold: NULLABLE('number'),
    assignments: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, value: { type: 'number' } }, required: ['name', 'value'] } },
  },
  required: ['action', 'query', 'tp', 'subject', 'all_students', 'names', 'value', 'delta', 'threshold', 'assignments'],
} as const;

type Flags = { dropFormat?: boolean; plainJson?: boolean; strict?: boolean };

export function buildChatRequest(env: AssistantEnv, message: string, flags: Flags = {}) {
  const responseFormat = flags.dropFormat
    ? undefined
    : { type: 'json_object' };

  return {
    model: env.model,
    stream: false,
    temperature: 0,
    max_tokens: 2048,
    ...(responseFormat ? { response_format: responseFormat } : {}),
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: flags.strict ? `${message}\n\n(Return ONLY the JSON object matching the schema.)` : message },
    ],
  };
}

/** Mengambil objek JSON dari teks balasan (boleh berpagar ```json atau diapit kalimat). */
export function extractJsonObject(content: string): unknown {
  const withoutThink = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(withoutThink);
  const body = (fenced ? fenced[1] : withoutThink).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new AssistantError('invalid', 'Balasan tidak memuat JSON');
  try { return JSON.parse(body.slice(start, end + 1)); } catch { throw new AssistantError('invalid', 'JSON tidak dapat dibaca'); }
}

/** Mengirim perintah ke 9Router dan mengembalikan objek JSON mentah (BELUM divalidasi). */
export async function interpretWithOllama(env: AssistantEnv, message: string, fetchImpl: typeof fetch = fetch): Promise<unknown> {
  const deadline = Date.now() + env.timeoutMs;
  const flags: Flags = {};
  for (let attempt = 0; attempt < 4; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new AssistantError('timeout', 'Waktu habis');
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), remaining);
    let res: Response;
    try {
      res = await fetchImpl(`${env.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'authorization': `Bearer ${env.apiKey}`,
        },
        body: JSON.stringify({ ...buildChatRequest(env, message, flags), stream: false }),
        signal: ctl.signal,
      });
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') throw new AssistantError('timeout', 'Waktu habis');
      throw new AssistantError('network', 'Tidak dapat menghubungi 9Router');
    } finally { clearTimeout(timer); }

    if (!res.ok) {
      let msg = '';
      try {
        const j = (await res.json()) as { error?: string | { message?: string } };
        msg = typeof j.error === 'string' ? j.error : (j.error?.message ?? '');
      } catch { /* bukan JSON */ }
      if (res.status === 401 || res.status === 403) throw new AssistantError('auth', msg || 'API Key 9Router tidak valid');
      if (res.status === 404) throw new AssistantError('model_missing', msg || 'Model tidak ditemukan');
      if (res.status === 400) {
        if (/response_format|json_object|json_schema|schema/i.test(msg) && !flags.dropFormat) { flags.dropFormat = true; continue; }
        throw new AssistantError('bad_request', msg || 'HTTP 400');
      }
      throw new AssistantError('unavailable', msg || `HTTP ${res.status}`);
    }

    let body: { choices?: Array<{ message?: { content?: unknown } }>; error?: string | { message?: string } };
    try { body = await res.json(); } catch { throw new AssistantError('invalid', 'Balasan 9Router bukan JSON'); }
    if (body.error) {
      const errMsg = typeof body.error === 'string' ? body.error : (body.error.message ?? 'Terjadi kesalahan pada 9Router');
      throw new AssistantError('invalid', errMsg);
    }
    const content = typeof body.choices?.[0]?.message?.content === 'string' ? body.choices[0].message.content : '';
    if (content.trim() === '') throw new AssistantError('no_result', 'Balasan kosong');
    try { return extractJsonObject(content); } catch (e) {
      if (!flags.strict) { flags.strict = true; continue; } // satu kali ulang dengan pengingat tegas
      throw e;
    }
  }
  throw new AssistantError('invalid', 'Terlalu banyak percobaan');
}
