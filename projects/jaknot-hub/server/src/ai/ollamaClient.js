import { AppError } from '../lib/errors.js';

/** "qwen3.5:4b" matches only itself; a name without a tag ("qwen3.5") matches ":latest" like Ollama does. */
export const modelMatches = (wanted, installed) => installed === wanted || (!wanted.includes(':') && installed === `${wanted}:latest`);

/** Removes reasoning blocks some models print. An unfinished block (cut off by the token limit) counts as empty. */
export function stripThinking(text) {
  if (typeof text !== 'string') return '';
  const closed = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  return closed.includes('<think>') ? closed.slice(0, closed.indexOf('<think>')).trim() : closed.trim();
}

const isTimeout = (e) => e?.name === 'TimeoutError' || e?.name === 'AbortError';

/**
 * Thin client for a LOCAL Ollama server using Node's built-in fetch (no extra dependency).
 * It only ever talks to the configured base URL; nothing here is sent to the browser.
 */
export function createOllamaClient({ baseUrl, model, timeoutMs = 120000, healthTimeoutMs = 3000, numCtx = 4096, maxTokens = 700, fetchImpl = globalThis.fetch }) {
  const url = (path) => `${baseUrl.replace(/\/$/, '')}${path}`;

  return {
    model,

    /** Never throws: the UI shows the state, and the server keeps running whatever Ollama does. */
    async health() {
      const base = { model, reachable: false, modelAvailable: false };
      try {
        const res = await fetchImpl(url('/api/tags'), { signal: AbortSignal.timeout(healthTimeoutMs) });
        if (!res.ok) return { ...base, status: 'error', message: `Ollama menjawab HTTP ${res.status}.` };
        const json = await res.json();
        if (!Array.isArray(json?.models)) return { ...base, status: 'error', message: 'Ollama menjawab dengan format yang tidak dikenal.' };
        const names = json.models.map((m) => m?.name || m?.model).filter(Boolean);
        if (!names.some((n) => modelMatches(model, n))) {
          return { ...base, reachable: true, status: 'model_missing', message: `Ollama berjalan, tetapi model "${model}" belum terpasang. Jalankan: ollama pull ${model}` };
        }
        return { ...base, reachable: true, modelAvailable: true, status: 'ready', message: `Ollama siap. Model "${model}" tersedia.` };
      } catch (e) {
        return { ...base, status: 'unreachable', message: isTimeout(e) ? 'Ollama tidak menjawab (timeout). Pastikan Ollama berjalan.' : 'Ollama tidak berjalan atau tidak dapat dijangkau. Jalankan Ollama lalu coba lagi.' };
      }
    },

    /** messages: [{ role: 'system'|'user'|'assistant', content }]. Resolves { content, model, totalMs }. */
    async chat(messages) {
      const timeoutError = () => new AppError(504, 'OLLAMA_TIMEOUT', `Ollama terlalu lama menjawab (lebih dari ${Math.round(timeoutMs / 1000)} detik). Coba pertanyaan yang lebih singkat, atau naikkan OLLAMA_TIMEOUT_MS.`);
      let res;
      try {
        res = await fetchImpl(url('/api/chat'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model, messages, stream: false, options: { temperature: 0.3, num_ctx: numCtx, num_predict: maxTokens } }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (e) {
        if (isTimeout(e)) throw timeoutError();
        throw new AppError(503, 'OLLAMA_UNAVAILABLE', 'Ollama tidak berjalan atau tidak dapat dijangkau. Jalankan Ollama lalu coba lagi.');
      }
      if (!res.ok) {
        let detail = '';
        try { detail = String((await res.json())?.error || ''); } catch { /* no JSON body */ }
        if (res.status === 404 && /not found|try pulling/i.test(detail)) throw new AppError(503, 'MODEL_NOT_INSTALLED', `Model "${model}" belum terpasang. Jalankan: ollama pull ${model}`);
        throw new AppError(502, 'OLLAMA_ERROR', `Ollama menjawab HTTP ${res.status}.`);
      }
      let json;
      try { json = await res.json(); } catch (e) {
        if (isTimeout(e)) throw timeoutError();
        throw new AppError(502, 'OLLAMA_BAD_RESPONSE', 'Jawaban Ollama tidak dapat dibaca.');
      }
      const content = stripThinking(json?.message?.content);
      if (!content) throw new AppError(502, 'OLLAMA_BAD_RESPONSE', 'Ollama mengembalikan jawaban kosong. Coba ulangi pertanyaan.');
      return { content, model: json.model || model, totalMs: Number.isFinite(json.total_duration) ? Math.round(json.total_duration / 1e6) : null };
    },
  };
}
