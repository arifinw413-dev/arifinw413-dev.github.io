// Klien 9Router (OpenAI-compatible API) khusus untuk AI Assistant Rapor (terpisah total dari modul OCR).
// Hanya dipanggil di server. Jangan pernah diekspos ke komponen klien atau memakai NEXT_PUBLIC_.

export const DEFAULT_OLLAMA_BASE_URL = 'http://localhost:20128/v1';
export const DEFAULT_OLLAMA_MODEL = 'if/gemini-2.5-flash';
export const DEFAULT_OLLAMA_TIMEOUT_MS = 90_000;

export type OllamaEnv = {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
};

export type AiErrorCode =
  | 'config'
  | 'auth'
  | 'timeout'
  | 'network'
  | 'model_missing'
  | 'unavailable'
  | 'invalid'
  | 'no_result';

export class AiError extends Error {
  code: AiErrorCode;
  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'AiError';
  }
}

export function readOllamaEnv(raw: { baseUrl?: string; apiKey?: string; model?: string; timeoutMs?: string }): OllamaEnv {
  const rawBase = (raw.baseUrl ?? process.env.NINE_ROUTER_BASE_URL ?? process.env.ASSISTANT_BASE_URL ?? '').trim() || DEFAULT_OLLAMA_BASE_URL;
  const baseUrl = rawBase.replace(/\/+$/, '');
  const apiKey = (raw.apiKey ?? process.env.NINE_ROUTER_API_KEY ?? process.env.ASSISTANT_API_KEY ?? '').trim();
  const model = (raw.model ?? process.env.NINE_ROUTER_ASSISTANT_MODEL ?? process.env.ASSISTANT_MODEL ?? '').trim() || DEFAULT_OLLAMA_MODEL;
  const rawTimeout = (raw.timeoutMs ?? '').trim();
  const problems: string[] = [];

  if (!/^https?:\/\/[^\s/]+(?::\d+)?(?:\/\S*)?$/.test(baseUrl)) {
    problems.push('NINE_ROUTER_BASE_URL harus berupa alamat HTTP/HTTPS yang valid (contoh: http://localhost:20128/v1)');
  }
  if (!apiKey || /^<.*>$/.test(apiKey) || /\s/.test(apiKey)) {
    problems.push('NINE_ROUTER_API_KEY belum diisi atau tidak valid');
  }
  if (!/^[A-Za-z0-9._:/-]+$/.test(model)) {
    problems.push('NINE_ROUTER_ASSISTANT_MODEL mengandung karakter yang tidak diizinkan');
  }

  let timeoutMs = DEFAULT_OLLAMA_TIMEOUT_MS;
  if (rawTimeout !== '') {
    const parsed = Number(rawTimeout);
    if (!Number.isFinite(parsed) || parsed < 5_000 || parsed > 300_000) {
      problems.push('NINE_ROUTER_ASSISTANT_TIMEOUT_MS harus antara 5000 sampai 300000 ms');
    } else {
      timeoutMs = Math.round(parsed);
    }
  }

  if (problems.length > 0) {
    throw new AiError('config', `Konfigurasi 9Router AI belum benar:\n- ${problems.join('\n- ')}`);
  }
  return { baseUrl, apiKey, model, timeoutMs };
}

export function aiUserMessage(e: unknown): string {
  if (!(e instanceof AiError)) {
    const msg = e instanceof Error ? e.message : String(e);
    return `AI Assistant gagal memproses permintaan: ${msg}`;
  }
  switch (e.code) {
    case 'config':
      return e.message;
    case 'auth':
      return 'API Key 9Router tidak valid atau belum diisi. Periksa NINE_ROUTER_API_KEY di .env.local.';
    case 'timeout':
      return 'AI membutuhkan waktu terlalu lama untuk merespons. Coba ulangi dengan perintah yang lebih singkat.';
    case 'network':
      return 'Layanan 9Router tidak aktif atau tidak dapat dihubungi. Pastikan 9Router berjalan dan NINE_ROUTER_BASE_URL benar.';
    case 'model_missing':
      return 'Model AI yang dikonfigurasi tidak ditemukan di 9Router. Periksa NINE_ROUTER_ASSISTANT_MODEL di .env.local.';
    case 'unavailable':
      return 'Layanan 9Router sedang bermasalah. Coba lagi sebentar lagi.';
    case 'invalid':
    case 'no_result':
      return 'AI tidak menghasilkan respons terstruktur yang dapat dipahami. Coba tuliskan perintah dengan lebih jelas.';
  }
}

export type ChatMessageInput = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export function buildOllamaChatRequest(model: string, messages: readonly ChatMessageInput[], useJsonFormat = true) {
  return {
    model,
    stream: false,
    temperature: 0,
    max_tokens: 512,
    ...(useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
    messages,
  };
}

/** Mengambil JSON dari balasan model, membersihkan blok <think> maupun pagar ```json bila ada. */
export function extractAiJson(content: string): unknown {
  const withoutThink = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(withoutThink);
  const body = (fenced ? fenced[1] : withoutThink).trim();
  const start = body.search(/[[{]/);
  if (start < 0) throw new AiError('invalid', 'Balasan AI tidak memuat JSON');
  const close = body[start] === '{' ? '}' : ']';
  const end = body.lastIndexOf(close);
  if (end <= start) throw new AiError('invalid', 'JSON balasan AI tidak lengkap');
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    throw new AiError('invalid', 'JSON balasan AI tidak valid');
  }
}

export async function callOllamaJson(opts: OllamaEnv & {
  messages: readonly ChatMessageInput[];
  fetchImpl?: typeof fetch;
}): Promise<unknown> {
  const doFetch = opts.fetchImpl ?? fetch;
  const deadline = Date.now() + opts.timeoutMs;
  let useJsonFormat = true;

  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new AiError('timeout', 'Waktu tunggu 9Router habis');
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), remaining);

    let res: Response;
    try {
      res = await doFetch(`${opts.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'authorization': `Bearer ${opts.apiKey}`,
        },
        body: JSON.stringify(buildOllamaChatRequest(opts.model, opts.messages, useJsonFormat)),
        signal: ctl.signal,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw new AiError('timeout', 'Waktu tunggu 9Router habis');
      }
      throw new AiError('network', 'Tidak dapat terhubung ke 9Router');
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      let errText = '';
      try {
        const j = (await res.json()) as { error?: string | { message?: string } };
        errText = typeof j?.error === 'string' ? j.error : (j?.error?.message ?? '');
      } catch {
        // Abaikan jika body error bukan JSON
      }
      if (res.status === 400 && useJsonFormat && /response_format|json_object/i.test(errText)) {
        useJsonFormat = false;
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        throw new AiError('auth', errText || 'API Key 9Router tidak valid');
      }
      if (res.status === 404 || /not found/i.test(errText)) {
        throw new AiError('model_missing', errText || `Model ${opts.model} tidak ditemukan`);
      }
      if (res.status === 400) {
        throw new AiError('invalid', errText || 'Permintaan ditolak 9Router');
      }
      throw new AiError('unavailable', errText || `HTTP ${res.status}`);
    }

    let body: { choices?: Array<{ message?: { content?: unknown } }>; error?: string | { message?: string } };
    try {
      body = await res.json();
    } catch {
      throw new AiError('invalid', 'Respons 9Router bukan JSON');
    }
    if (body.error) {
      const errMsg = typeof body.error === 'string' ? body.error : (body.error.message ?? 'Kesalahan 9Router');
      throw new AiError('invalid', errMsg);
    }

    const content = typeof body?.choices?.[0]?.message?.content === 'string' ? body.choices[0].message.content : '';
    if (content.trim() === '') {
      throw new AiError('no_result', '9Router mengembalikan balasan kosong');
    }
    return extractAiJson(content);
  }
  throw new AiError('invalid', 'Gagal memproses respons 9Router');
}
