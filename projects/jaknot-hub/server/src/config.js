import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARKUP_RANGE } from '../../shared/pricing.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Minimal .env loader (no dependency). Real environment variables win over the file. */
export function loadEnvFile(file = path.join(ROOT, '.env')) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 1) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
  }
  return out;
}

const num = (v, d) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));
const bool = (v, d) => (v === undefined || v === '' ? d : !['false', '0', 'no'].includes(String(v).toLowerCase()));
const abs = (p) => (path.isAbsolute(p) ? p : path.resolve(ROOT, p));

export function buildConfig(env = { ...loadEnvFile(), ...process.env }) {
  const errors = [];
  const markup = num(env.DEFAULT_MARKUP_PCT, 30);
  if (markup < MARKUP_RANGE.min || markup > MARKUP_RANGE.max) errors.push(`DEFAULT_MARKUP_PCT must be between ${MARKUP_RANGE.min} and ${MARKUP_RANGE.max}`);

  let supplierOrigin = null;
  if (env.SUPPLIER_BASE_URL) {
    try {
      const u = new URL(env.SUPPLIER_BASE_URL);
      if (!/^https?:$/.test(u.protocol)) throw new Error('protocol');
      supplierOrigin = u.origin;
    } catch { errors.push('SUPPLIER_BASE_URL is not a valid http(s) URL'); }
  }
  const limitMax = Math.min(num(env.SUPPLIER_IMPORT_LIMIT_MAX, 100), 100);

  // Local AI (Ollama). Sized for a small machine (8 GB RAM, no GPU): small model, small context, bounded answers.
  const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)));
  let ollamaBase = 'http://127.0.0.1:11434';
  if (env.OLLAMA_BASE_URL) {
    try {
      const u = new URL(env.OLLAMA_BASE_URL);
      if (!/^https?:$/.test(u.protocol)) throw new Error('protocol');
      ollamaBase = env.OLLAMA_BASE_URL.replace(/\/$/, '');
    } catch { errors.push('OLLAMA_BASE_URL is not a valid http(s) URL'); }
  }
  if (errors.length) throw new Error(`Invalid configuration:\n- ${errors.join('\n- ')}`);

  return {
    root: ROOT,
    env: env.NODE_ENV || 'development',
    port: num(env.PORT, 3001),
    host: env.HOST || '127.0.0.1',
    logLevel: env.LOG_LEVEL || 'info',
    corsOrigins: (env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
    databasePath: env.DATABASE_PATH === ':memory:' ? ':memory:' : abs(env.DATABASE_PATH || './data/jaknot.sqlite'),
    supplier: {
      baseUrl: supplierOrigin ? env.SUPPLIER_BASE_URL : null,
      origin: supplierOrigin,
      profileDir: abs(env.SUPPLIER_PROFILE_DIR || './data/browser-profile'),
      requestDelayMs: Math.max(num(env.SUPPLIER_REQUEST_DELAY_MS, 4000), 1000),
      maxPages: num(env.SUPPLIER_MAX_PAGES, 20),
      importLimitMax: limitMax,
      respectRobots: bool(env.SUPPLIER_RESPECT_ROBOTS, true),
      selectorsFile: abs(env.SUPPLIER_SELECTORS_FILE || './config/supplier.selectors.json'),
      headless: false, // the user must see the window to log in
    },
    ai: {
      baseUrl: ollamaBase,
      model: (env.OLLAMA_MODEL || 'qwen3.5:4b').trim(),
      timeoutMs: clamp(env.OLLAMA_TIMEOUT_MS, 5000, 600000, 120000),
      numCtx: clamp(env.OLLAMA_NUM_CTX, 1024, 16384, 4096),
      maxTokens: clamp(env.OLLAMA_MAX_TOKENS, 100, 2000, 700),
      maxMessageChars: clamp(env.AI_MAX_MESSAGE_CHARS, 100, 4000, 2000),
    },
    tiktok: { templatesDir: abs(env.TIKTOK_TEMPLATES_DIR || './templates') },
    pricing: {
      markupPct: markup,
      packingFee: num(env.DEFAULT_PACKING_FEE, 3000),
      marketplaceFeePct: num(env.DEFAULT_MARKETPLACE_FEE_PCT, 6.5),
    },
  };
}
