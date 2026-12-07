const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const SENSITIVE_KEY = /pass(word)?|cookie|token|secret|session|authorization|auth|csrf|storage|credential|api[-_]?key/i;

/** Deep-copies a value, masking sensitive keys and long token-like strings. */
export function redact(value, depth = 0) {
  if (value == null || depth > 6) return value;
  if (typeof value === 'string') return /^[A-Za-z0-9_\-.=%]{40,}$/.test(value) ? '[redacted-token]' : value;
  if (value instanceof Error) return { name: value.name, message: redact(value.message, depth + 1), code: value.code };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SENSITIVE_KEY.test(k) ? '[redacted]' : redact(v, depth + 1)]));
  }
  return value;
}

export function createLogger({ level = 'info', sink = console } = {}) {
  const min = LEVELS[level] ?? LEVELS.info;
  const emit = (lvl, msg, meta) => {
    if (LEVELS[lvl] < min) return;
    const line = JSON.stringify({ t: new Date().toISOString(), level: lvl, msg, ...(meta ? { meta: redact(meta) } : {}) });
    (lvl === 'error' ? sink.error : lvl === 'warn' ? sink.warn : sink.log)(line);
  };
  return { debug: (m, x) => emit('debug', m, x), info: (m, x) => emit('info', m, x), warn: (m, x) => emit('warn', m, x), error: (m, x) => emit('error', m, x) };
}
