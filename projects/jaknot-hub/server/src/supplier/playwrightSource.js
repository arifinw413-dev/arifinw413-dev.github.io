import { AppError, BlockedError } from '../lib/errors.js';
import { parseRobots } from './robots.js';
import { mapJsonLdProduct, rewriteImageUrls } from './parse.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BLOCK_STATUS = new Set([401, 403, 429]);
const UA_TOKEN = 'JaknotHubImporter/0.1 (owner-authorised catalog access)';
// Generic challenge widgets. We only DETECT them in order to stop; we never interact with or solve them.
const CHALLENGE_SELECTOR = 'iframe[src*="captcha" i], iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i], iframe[src*="turnstile" i]';

/**
 * Browser-backed supplier source. It contains NO site-specific selectors: everything comes from the
 * selectors config the owner verified against the real pages.
 */
export class PlaywrightSource {
  constructor({ baseUrl, profileDir, getSelectors, delayMs = 4000, respectRobots = true, headless = false, logger, chromium, onClose }) {
    Object.assign(this, { baseUrl, profileDir, getSelectors, delayMs, respectRobots, headless, logger, onClose });
    this.origin = new URL(baseUrl).origin;
    this.baseUrl = baseUrl;
    this._chromium = chromium;
    this.context = null; this.page = null; this.detailPage = null;
    this.lastNavAt = 0; this.robots = null;
  }

  async launch() {
    let chromium = this._chromium;
    if (!chromium) {
      try { ({ chromium } = await import('playwright')); }
      catch { throw new AppError(500, 'PLAYWRIGHT_MISSING', 'Playwright is not installed. Run: npm --prefix server install && npm --prefix server run playwright:install'); }
    }
    try {
      // A dedicated persistent profile: the user logs in by hand and the session stays inside this folder.
      this.context = await chromium.launchPersistentContext(this.profileDir, { headless: this.headless });
    } catch (e) {
      throw new AppError(500, 'BROWSER_LAUNCH_FAILED', `Could not start Chromium (${String(e.message).split('\n')[0]}). Try: npm --prefix server run playwright:install`);
    }
    this.context.on('close', () => { this.context = null; this.page = null; this.detailPage = null; this.onClose?.(); });
    this.page = this.context.pages()[0] || (await this.context.newPage());
    return this;
  }

  get isOpen() { return !!this.context; }
  currentUrl() { return this.page ? this.page.url() : null; }

  assertSameOrigin(url) {
    let u;
    try { u = new URL(url, this.origin); } catch { throw new AppError(400, 'BAD_URL', 'Invalid URL'); }
    if (u.origin !== this.origin) throw new AppError(400, 'OFF_ORIGIN', `Refusing to navigate outside ${this.origin}`);
    return u;
  }

  async loadRobots() {
    if (this.robots) return this.robots;
    try {
      const res = await fetch(`${this.origin}/robots.txt`, { headers: { 'user-agent': UA_TOKEN }, signal: AbortSignal.timeout(8000) });
      this.robots = res.ok ? parseRobots(await res.text()) : parseRobots('');
    } catch { this.robots = parseRobots(''); }
    return this.robots;
  }

  async assertNoChallenge(page) {
    if (await page.locator(CHALLENGE_SELECTOR).count()) {
      throw new BlockedError('CHALLENGE', 'A CAPTCHA or security challenge appeared. The importer stopped and does not attempt to solve or bypass it.');
    }
  }

  /** Every automated page load goes through here: same-origin, robots, rate limit, block detection. */
  async navigate(url, page = this.page) {
    const u = this.assertSameOrigin(url);
    if (this.respectRobots && !(await this.loadRobots()).isAllowed(u.pathname + u.search)) {
      throw new BlockedError('ROBOTS_DISALLOWED', `robots.txt disallows automated access to ${u.pathname}. Import stopped. Ask the supplier for permission or an export instead.`);
    }
    const wait = this.lastNavAt + this.delayMs - Date.now();
    if (this.lastNavAt && wait > 0) await sleep(wait);
    const resp = await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 45000 });
    this.lastNavAt = Date.now();
    if (resp && BLOCK_STATUS.has(resp.status())) throw new BlockedError(`HTTP_${resp.status()}`, `The supplier answered HTTP ${resp.status()}. Access is restricted, so the importer stopped.`);
    await this.assertNoChallenge(page);
  }

  async openBase() { await this.navigate(this.baseUrl); }
  openUrl(url) { return this.navigate(url); }

  /** true / false when login selectors are configured, null when we cannot tell. */
  async isLoggedIn() {
    const { loggedInSelector, loggedOutSelector } = this.getSelectors()?.login || {};
    if (!this.page) return null;
    if (loggedInSelector) return (await this.page.locator(loggedInSelector).count()) > 0;
    if (loggedOutSelector) return (await this.page.locator(loggedOutSelector).count()) === 0;
    return null;
  }

  async readListing() {
    const cfg = this.getSelectors()?.listing;
    await this.assertNoChallenge(this.page);
    if (cfg?.jsonLd?.enabled) return (await this.page.evaluate(extractJsonLdProducts)).map(mapJsonLdProduct);
    if (!cfg?.itemSelector) throw new AppError(422, 'SELECTORS_NOT_CONFIGURED', 'listing.itemSelector is not configured');
    // Client-rendered pages may need a moment; a timeout simply yields "no items" (reported by the importer).
    await this.page.waitForSelector(cfg.itemSelector, { timeout: 10000 }).catch(() => {});
    const raw = await this.page.evaluate(extractListing, { itemSelector: cfg.itemSelector, fields: cfg.fields || {} });
    return raw.map((r) => ({ ...r, images: r.image ? [r.image] : [] }));
  }

  async goNext() {
    const pg = this.getSelectors()?.pagination || {};
    if (pg.pageParam) {
      // URL-based pagination (?page=N): the same navigation a person would do by editing the address.
      const u = new URL(this.page.url());
      const cur = Number(u.searchParams.get(pg.pageParam) || 1);
      u.searchParams.set(pg.pageParam, String(cur + 1));
      await this.navigate(u.href);
      return true;
    }
    const sel = pg.nextSelector;
    if (!sel) return false;
    const el = this.page.locator(sel).first();
    if (!(await el.count())) return false;
    const info = await el.evaluate((n) => ({
      href: n.getAttribute('href'),
      disabled: n.hasAttribute('disabled') || n.getAttribute('aria-disabled') === 'true' || /\bdisabled\b/i.test(n.className || '') || /\bdisabled\b/i.test(n.parentElement?.className || ''),
    }));
    if (info.disabled) return false;
    if (info.href && !info.href.startsWith('#') && !info.href.startsWith('javascript:')) {
      const next = this.assertSameOrigin(info.href);
      if (next.href === this.page.url()) return false;
      await this.navigate(next.href);
      return true;
    }
    // Button-style pagination (no href): click, then wait until the listing really changed.
    const before = await this.signature();
    const wait = this.lastNavAt + this.delayMs - Date.now();
    if (wait > 0) await sleep(wait);
    await el.click();
    this.lastNavAt = Date.now();
    for (let i = 0; i < 20; i += 1) {
      await sleep(500);
      await this.assertNoChallenge(this.page);
      if ((await this.signature()) !== before) return true;
    }
    return false;
  }

  async signature() {
    const item = this.getSelectors()?.listing?.itemSelector;
    return this.page.evaluate((s) => [...document.querySelectorAll(s)].slice(0, 3).map((e) => (e.innerText || '').slice(0, 60)).join('|'), item);
  }

  async readDetail(url) {
    const cfg = this.getSelectors()?.detail;
    if (!cfg?.enabled) return {};
    if (!this.detailPage) this.detailPage = await this.context.newPage();
    await this.navigate(url, this.detailPage);
    const out = await this.detailPage.evaluate(extractDetail, { fields: cfg.fields || {}, labelPairs: cfg.labelPairs || [] });
    if (Array.isArray(out.images) && cfg.imageRewrite) out.images = rewriteImageUrls(out.images, cfg.imageRewrite);
    if (cfg.jsonLd?.enabled) {
      // Detail pages can list several variants: only use the one whose offer URL is this very page. Never guess.
      const here = new URL(this.detailPage.url()); const same = (u) => { try { const x = new URL(u); return x.origin + x.pathname === here.origin + here.pathname; } catch { return false; } };
      const first = (await this.detailPage.evaluate(extractJsonLdProducts)).find((pr) => same([].concat(pr.offers || [])[0]?.url) || same(pr.url));
      if (first) { const m = mapJsonLdProduct(first); for (const k of ['description', 'images', 'weight', 'brand', 'sku']) if (out[k] === undefined || out[k] === null || out[k] === '') out[k] = m[k]; }
    }
    return out;
  }

  async close() { try { await this.context?.close(); } catch { /* already closed */ } this.context = null; }
}

/* ---- run inside the browser page: generic readers driven only by the supplied selector specs ---- */
function extractListing({ itemSelector, fields }) {
  const pick = (el, spec) => {
    if (!el) return null;
    if (!spec.attribute || spec.attribute === 'text') return (el.innerText ?? el.textContent ?? '').trim();
    const v = el.getAttribute(spec.attribute);
    if (v && (spec.attribute === 'href' || spec.attribute === 'src')) { try { return new URL(v, location.href).href; } catch { return v; } }
    return v;
  };
  const read = (root, spec) => {
    if (!spec || !spec.selector) return undefined;
    if (spec.all) return [...root.querySelectorAll(spec.selector)].map((e) => pick(e, spec)).filter(Boolean);
    const el = root.matches && root.matches(spec.selector) ? root : root.querySelector(spec.selector);
    return pick(el, spec);
  };
  return [...document.querySelectorAll(itemSelector)].map((el) => Object.fromEntries(Object.entries(fields).map(([k, s]) => [k, read(el, s)])));
}

function extractDetail({ fields, labelPairs }) {
  const pick = (el, spec) => {
    if (!el) return null;
    if (!spec.attribute || spec.attribute === 'text') return (el.innerText ?? el.textContent ?? '').trim();
    const v = el.getAttribute(spec.attribute);
    if (v && (spec.attribute === 'href' || spec.attribute === 'src')) { try { return new URL(v, location.href).href; } catch { return v; } }
    return v;
  };
  const out = {};
  for (const [k, spec] of Object.entries(fields)) {
    if (!spec || typeof spec !== 'object' || !spec.selector) continue;
    out[k] = spec.all ? [...document.querySelectorAll(spec.selector)].map((e) => pick(e, spec)).filter(Boolean) : pick(document.querySelector(spec.selector), spec);
  }
  // Label/value pairs found by the label's visible text (robust to changing CSS class names).
  const norm = (t) => (t || '').replace(/\s+/g, ' ').trim();
  for (const { label, field } of labelPairs || []) {
    const want = String(label).toLowerCase();
    const el = [...document.querySelectorAll('body *')].find((e) => e.children.length === 0 && norm(e.innerText ?? e.textContent).toLowerCase() === want);
    if (!el) continue;
    let node = el; let v = null;
    for (let i = 0; i < 3 && node && !v; i += 1) { v = node.nextElementSibling ? norm(node.nextElementSibling.innerText) : null; node = node.parentElement; }
    if (v) out[field] = v;
  }
  if (fields.specRowSelector) {
    const specs = {};
    for (const row of document.querySelectorAll(fields.specRowSelector)) {
      const k = fields.specKeySelector ? row.querySelector(fields.specKeySelector)?.innerText : null;
      const v = fields.specValueSelector ? row.querySelector(fields.specValueSelector)?.innerText : null;
      if (k && v) specs[k.trim()] = v.trim();
    }
    out.specifications = specs;
  }
  return out;
}

/** Runs in the page: collects schema.org Product nodes from JSON-LD (handles arrays, @graph and ItemList). */
function extractJsonLdProducts() {
  const found = [];
  const visit = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(visit); return; }
    if ([].concat(n['@type'] || []).includes('Product')) found.push(n);
    if (n['@graph']) visit(n['@graph']);
    if (n.itemListElement) visit([].concat(n.itemListElement).map((e) => (e && e.item) || e));
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => { try { visit(JSON.parse(sc.textContent)); } catch { /* ignore invalid JSON-LD */ } });
  return found;
}
