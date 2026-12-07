import { AppError } from '../lib/errors.js';
import { buildBusinessContext } from './context.js';
import { buildMessages } from './prompt.js';

/**
 * Read-only AI analyst: it reads from the repositories, calls the local model, and returns text.
 * There are no tools, no SQL and no writes. One question at a time, because a small local model
 * on a modest computer would otherwise queue up requests.
 */
export function createAiService({ client, productRepo, settingsRepo, now = () => new Date() }) {
  let busy = false;
  return {
    health: () => client.health(),

    async chat({ message, history = [] }) {
      if (busy) throw new AppError(429, 'AI_BUSY', 'Asisten sedang menjawab pertanyaan lain. Tunggu sebentar lalu coba lagi.');
      busy = true;
      try {
        const { context, dataStatus } = buildBusinessContext({ productRepo, settingsRepo, message, now: now() });
        const started = Date.now();
        const r = await client.chat(buildMessages({ context, history, message }));
        return { reply: r.content, model: r.model, dataStatus, elapsedMs: Date.now() - started };
      } finally {
        busy = false;
      }
    },
  };
}
