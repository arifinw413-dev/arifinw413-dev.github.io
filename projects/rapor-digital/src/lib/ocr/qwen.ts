// Klien OCR melalui 9Router (OpenAI-compatible API). Hanya dipakai di server.
import type { ImageType } from './image.ts';
import { VisionError, type VisionResult, type VisionRow } from './vision.ts';

export const DEFAULT_QWEN_BASE_URL = 'http://localhost:20128/v1';
export const DEFAULT_QWEN_MODEL = 'if/gemini-2.5-flash';
export type QwenEnv = { baseUrl: string; apiKey: string; model: string };

export function readQwenEnv(raw: { baseUrl?: string; apiKey?: string; model?: string }): QwenEnv {
  let baseUrl = (raw.baseUrl ?? process.env.NINE_ROUTER_BASE_URL ?? process.env.ASSISTANT_BASE_URL ?? DEFAULT_QWEN_BASE_URL).trim().replace(/\/+$/, '') || DEFAULT_QWEN_BASE_URL;
  const apiKey = (raw.apiKey ?? process.env.NINE_ROUTER_API_KEY ?? process.env.ASSISTANT_API_KEY ?? '').trim();
  const model = (raw.model ?? process.env.NINE_ROUTER_OCR_MODEL ?? process.env.OCR_MODEL ?? process.env.ASSISTANT_MODEL ?? '').trim() || DEFAULT_QWEN_MODEL;
  const problems: string[] = [];
  try {
    const u = new URL(baseUrl);
    if (!['http:', 'https:'].includes(u.protocol)) problems.push('NINE_ROUTER_BASE_URL harus menggunakan http atau https');
    if (u.username || u.password) problems.push('NINE_ROUTER_BASE_URL tidak boleh berisi nama pengguna atau kata sandi');
  } catch { problems.push('NINE_ROUTER_BASE_URL bukan alamat URL yang valid'); }
  if (!apiKey || /^<.*>$/.test(apiKey) || /\s/.test(apiKey)) {
    problems.push('NINE_ROUTER_API_KEY belum diisi atau tidak valid');
  }
  if (!/^[A-Za-z0-9._:/-]+$/.test(model)) problems.push('NINE_ROUTER_OCR_MODEL tidak valid');
  if (problems.length) throw new VisionError('config', `Konfigurasi 9Router OCR belum benar:\n- ${problems.join('\n- ')}\n\nPerbaikan: periksa NINE_ROUTER_BASE_URL, NINE_ROUTER_API_KEY, dan NINE_ROUTER_OCR_MODEL di .env.local, lalu mulai ulang server.`);
  return { baseUrl, apiKey, model };
}

export const PROMPT = [
  'This image is a school score list written in Indonesian. Extract every student row.',
  'Return ONLY valid JSON in exactly this format, with no other text:',
  '{"kolom_nilai": 1, "data": [{"nama_siswa": "...", "nilai": "...", "tujuan_pembelajaran": null}]}',
  'Rules:',
  '- One object per student row. Copy each name exactly as written. Do not correct spelling. Do not include row numbers in the name.',
  '- "nilai" is the score exactly as written (keep a decimal comma if present). If the score cell is empty use "".',
  '- If there is more than one score column, use the right-most one and set "kolom_nilai" to the number of score columns; otherwise set it to 1.',
  '- Replace any single character that is blurry or unreadable with an English question mark (?).',
  '- "tujuan_pembelajaran" is the learning objective text or code (for example "TP 3") if the image shows one, otherwise null.',
  '- Do not invent rows and do not omit rows.',
].join('\n');

export function buildQwenRequest(model: string, mediaType: ImageType, base64: string, prompt = PROMPT, useJsonFormat = true) {
  return {
    model,
    stream: false,
    temperature: 0,
    ...(useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${mediaType};base64,${base64}` } },
        ],
      },
    ],
  };
}

/** Mengambil objek/larik JSON dari teks balasan: boleh dibungkus ```json dan boleh ada kalimat di sekitarnya. */
export function extractJson(content: string): unknown {
  const t = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  const body = fenced ? fenced[1] : t;
  const start = body.search(/[[{]/);
  if (start < 0) throw new VisionError('invalid', 'Balasan tidak memuat JSON');
  const close = body[start] === '{' ? '}' : ']';
  const end = body.lastIndexOf(close);
  if (end <= start) throw new VisionError('invalid', 'JSON tidak lengkap');
  try { return JSON.parse(body.slice(start, end + 1)); } catch { throw new VisionError('invalid', 'JSON tidak dapat dibaca'); }
}

const MAX_ROWS = 200;
const HEADER_WORDS = new Set(['NAMA', 'NAMA SISWA', 'NAMA PESERTA DIDIK', 'NO', 'NOMOR', 'NILAI']);
const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Memeriksa keluaran model secara defensif: kunci boleh berbeda, nilai boleh angka, baris judul dibuang. */
export function parseQwenResult(value: unknown): VisionResult {
  const obj = (typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
  const list = Array.isArray(value) ? value : (obj.data ?? obj.rows ?? obj.siswa);
  if (!Array.isArray(list)) throw new VisionError('invalid', 'Hasil tidak memuat daftar baris');
  if (list.length > MAX_ROWS) throw new VisionError('invalid', 'Terlalu banyak baris terbaca');

  const rows: VisionRow[] = [];
  for (const it of list) {
    if (typeof it !== 'object' || it === null) continue;
    const r = it as Record<string, unknown>;
    const name = clean(r.nama_siswa ?? r.nama ?? r.name, 120).replace(/^\d+\s*[.)-]?\s+/, '');
    if (name === '' || HEADER_WORDS.has(name.toUpperCase())) continue;
    const scoreText = clean(r.nilai ?? r.score, 20);
    const tpRaw = clean(r.tujuan_pembelajaran ?? r.tp, 200);
    rows.push({
      name,
      scoreText,
      legible: !/\?/.test(name + scoreText), // Qwen-OCR tidak memberi keyakinan per baris; "?" adalah tanda resminya
      note: null,
      tp: tpRaw === '' || /^(null|none|-|n\/a)$/i.test(tpRaw) ? null : tpRaw,
    });
  }
  const cols = typeof obj.kolom_nilai === 'number' && Number.isFinite(obj.kolom_nilai) ? Math.max(0, Math.round(obj.kolom_nilai)) : 1;

  const freq = new Map<string, number>();
  for (const r of rows) if (r.tp) freq.set(r.tp, (freq.get(r.tp) ?? 0) + 1);
  let tp: string | null = null, best = 0;
  for (const [k, n] of freq) if (n > best) { best = n; tp = k; }
  return { rows, scoreColumns: cols, tujuanPembelajaran: tp };
}

export async function readScoreSheet(opts: QwenEnv & { mediaType: ImageType; base64: string; fetchImpl?: typeof fetch; timeoutMs?: number }): Promise<VisionResult> {
  const doFetch = opts.fetchImpl ?? fetch;
  const deadline = Date.now() + (opts.timeoutMs ?? 300_000);
  let useJsonFormat = true;

  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new VisionError('timeout', 'Waktu habis');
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
        body: JSON.stringify(buildQwenRequest(opts.model, opts.mediaType, opts.base64, PROMPT, useJsonFormat)),
        signal: ctl.signal,
      });
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') throw new VisionError('timeout', 'Waktu habis');
      throw new VisionError('network', 'Tidak dapat menghubungi 9Router');
    } finally { clearTimeout(timer); }

    if (!res.ok) {
      let message = '';
      try {
        const j = await res.json() as { error?: string | { message?: string } };
        message = typeof j.error === 'string' ? j.error : (j.error?.message ?? '');
      } catch {}
      if (res.status === 400 && useJsonFormat && /response_format|json_object/i.test(message)) {
        useJsonFormat = false;
        continue;
      }
      if (res.status === 401) throw new VisionError('auth', message || 'API Key tidak valid');
      if (res.status === 403) throw new VisionError('access', message || 'Akses ditolak');
      if (res.status === 404) throw new VisionError('model_missing', message || 'Model tidak ditemukan di 9Router');
      if (res.status === 429) throw new VisionError('rate_limit', message || 'Terlalu banyak permintaan');
      if (res.status === 402) throw new VisionError('quota', message || 'Kuota habis');
      if (res.status === 400 && /image|vision|multimodal|does not support/i.test(message)) throw new VisionError('vision_unsupported', 'Model tidak mendukung input gambar');
      if (res.status >= 500) throw new VisionError('unavailable', 'Layanan 9Router gagal memproses permintaan');
      throw new VisionError('bad_request', message || `9Router menolak permintaan (HTTP ${res.status})`);
    }

    let body: { choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }>; error?: string | { message?: string } };
    try { body = await res.json(); } catch { throw new VisionError('invalid', 'Balasan 9Router bukan JSON'); }
    if (body.error) {
      const errMsg = typeof body.error === 'string' ? body.error : (body.error.message ?? 'Terjadi kesalahan pada 9Router');
      throw new VisionError('invalid', errMsg);
    }
    const choice = body.choices?.[0];
    const content = typeof choice?.message?.content === 'string' ? choice.message.content : '';
    if (!content.trim()) throw new VisionError('no_result', 'Balasan kosong');
    if (choice?.finish_reason === 'length') throw new VisionError('truncated', 'Balasan terpotong');
    return parseQwenResult(extractJson(content));
  }
  throw new VisionError('invalid', 'Gagal membaca foto');
}
