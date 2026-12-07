import { calculatePricing, MARKUP_RANGE, LISTING_PRICE_STEP } from '../../shared/pricing.js';
import { resolvePricingInput, RULE_MARKETPLACES, hasCondition } from '../../shared/pricingRules.js';
import { createValidator } from './lib/validate.js';
import { AppError, NotFoundError } from './lib/errors.js';
import { SORT_KEYS } from './db/productRepo.js';
import { missingSelectors } from './supplier/selectors.js';
import { createSettingsRepo } from './db/settingsRepo.js';
import { createRulesRepo } from './db/rulesRepo.js';
import { CHANNEL_VALUES } from './export/shopeeExport.js';
import { createOllamaClient } from './ai/ollamaClient.js';
import { createAiService } from './ai/aiService.js';

/**
 * Framework-free request handlers: ({ query, params, body }) -> { status?, body }.
 * Express only adapts them (see app.js), so they can be tested without an HTTP server.
 */
export function createHandlers({ config, db, productRepo, importRepo, connector, importer, getSelectors, tiktok, shopee, settingsRepo: givenSettings, rulesRepo: givenRules, ai: givenAi, version = '0.1.0', startedAt = Date.now() }) {
  const settingsRepo = givenSettings ?? createSettingsRepo(db, config);
  const rulesRepo = givenRules ?? createRulesRepo(db);
  // Local AI analyst (read-only). Created lazily-safe: nothing contacts Ollama until a request arrives.
  const ai = givenAi ?? createAiService({ client: createOllamaClient(config.ai), productRepo, settingsRepo });
  // The price shown in the catalog list is the Shopee target price, using the owner's Shopee settings + matching rule.
  const priced = (p, rules = rulesRepo.list()) => {
    const eff = resolvePricingInput(settingsRepo.pricingFor('shopee'), rules, p, 'shopee');
    return {
      ...p,
      pricing: calculatePricing({ supplierPrice: p.supplierPrice, packingFee: eff.packingFee, markupPct: eff.markupPct, marketplaceFeePct: eff.marketplaceFeePct, additionalCosts: 0, roundUpTo: LISTING_PRICE_STEP }),
    };
  };

  const setLiveHandler = ({ params, body }) => {
      const v = createValidator();
      const id = v.int(params.id, 'id', { min: 1, required: true });
      const marketplace = v.oneOf(body?.marketplace, 'marketplace', ['tiktok', 'shopee'], 'tiktok');
      if (body?.live === undefined || body?.live === '') v.fail('live', 'is required (true or false)');
      const live = v.bool(body?.live, 'live', false);
      v.done();
      if (!productRepo.setLive(id, marketplace, live)) throw new NotFoundError('Product');
      return { body: productRepo.getById(id)[marketplace] };
  };

  const needShopee = () => { if (!shopee) throw new AppError(501, 'EXPORT_UNAVAILABLE', 'Shopee export is not configured'); return shopee; };
  const needExporter = () => { if (!tiktok) throw new AppError(501, 'EXPORT_UNAVAILABLE', 'TikTok Shop export is not configured'); return tiktok; };
  const parseRuleBody = (body, idRaw) => {
    const v = createValidator();
    const id = idRaw !== undefined ? v.int(idRaw, 'id', { min: 1, required: true }) : undefined;
    const b = body && typeof body === 'object' ? body : {};
    const name = v.str(b.name, 'name', { max: 100, required: true });
    if (name === '') v.fail('name', 'is required');
    const marketplace = v.oneOf(b.marketplace, 'marketplace', RULE_MARKETPLACES, 'all');
    const markupPct = v.num(b.markupPct, 'markupPct', { min: MARKUP_RANGE.min, max: MARKUP_RANGE.max, required: true });
    const rawFee = b.marketplaceFeePct;
    const marketplaceFeePct = rawFee === null || rawFee === undefined || rawFee === '' ? null : v.num(rawFee, 'marketplaceFeePct', { min: 0, max: 50 });
    const enabled = v.bool(b.enabled, 'enabled', true);
    const m = b.match && typeof b.match === 'object' ? b.match : {};
    const optStr = (val, field) => (val === null || val === undefined || val === '' ? null : v.str(val, field, { max: 100 }) || null);
    const optInt = (val, field) => (val === null || val === undefined || val === '' ? null : v.int(val, field, { min: 0 }));
    const brand = optStr(m.brand, 'match.brand');
    const keyword = optStr(m.keyword, 'match.keyword');
    const minCost = optInt(m.minCost, 'match.minCost');
    const maxCost = optInt(m.maxCost, 'match.maxCost');
    if (minCost !== null && minCost !== undefined && maxCost !== null && maxCost !== undefined && maxCost < minCost) {
      v.fail('match.maxCost', 'must be at least the minimum cost');
    }
    const match = { brand, keyword, minCost, maxCost };
    if (!hasCondition(match)) v.fail('match', 'give at least one condition (brand, keyword or cost range)');
    v.done();
    return { id, rule: { name, marketplace, match, markupPct, marketplaceFeePct, enabled } };
  };
  const idList = (v, field, raw) => {
    if (!Array.isArray(raw) || !raw.length) { v.fail(field, 'must be a non-empty list'); return []; }
    if (raw.length > 100) { v.fail(field, 'at most 100 products per export'); return []; }
    return raw.map((x) => { const n = Number(x); if (!Number.isInteger(n) || n < 1) { v.fail(field, 'must contain product ids'); return 0; } return n; });
  };

  return {
    health() {
      let dbOk = true;
      try { db.prepare('SELECT 1').get(); } catch { dbOk = false; }
      return { status: dbOk ? 200 : 503, body: { status: dbOk ? 'ok' : 'degraded', database: dbOk ? 'ok' : 'unavailable', version, uptimeSeconds: Math.round((Date.now() - startedAt) / 1000), time: new Date().toISOString() } };
    },

    listProducts({ query }) {
      const v = createValidator();
      const q = {
        search: v.str(query.search, 'search', { max: 100 }),
        category: v.str(query.category, 'category', { max: 100 }),
        brand: v.str(query.brand, 'brand', { max: 100 }),
        inStock: v.bool(query.inStock, 'inStock', undefined),
        minPrice: v.int(query.minPrice, 'minPrice', { min: 0 }),
        maxPrice: v.int(query.maxPrice, 'maxPrice', { min: 0 }),
        sort: v.oneOf(query.sort, 'sort', SORT_KEYS, 'newest'),
        page: v.int(query.page, 'page', { min: 1, def: 1 }),
        pageSize: v.int(query.pageSize, 'pageSize', { min: 1, max: 100, def: 20 }),
      };
      v.done();
      const r = productRepo.list(q);
      const rules = rulesRepo.list();
      return { body: { items: r.items.map((p) => priced(p, rules)), pagination: { page: r.page, pageSize: r.pageSize, total: r.total, totalPages: r.totalPages } } };
    },

    productStats() { return { body: productRepo.stats() }; },

    getProduct({ params }) {
      const v = createValidator();
      const id = v.int(params.id, 'id', { min: 1, required: true });
      v.done();
      const p = productRepo.getById(id);
      if (!p) throw new NotFoundError('Product');
      return { body: { ...priced(p), history: productRepo.history(id), exports: productRepo.exportHistory(id) } };
    },

    setProductImages({ params, body }) {
      const v = createValidator();
      const id = v.int(params.id, 'id', { min: 1, required: true });
      const strList = (raw, field) => {
        if (raw === undefined || raw === null) return [];
        if (!Array.isArray(raw) || raw.length > 100 || raw.some((x) => typeof x !== 'string' || x.length > 2000)) { v.fail(field, 'must be a list of photo URLs'); return []; }
        return raw;
      };
      const hidden = strList(body?.hidden, 'hidden');
      const main = body?.main === undefined || body?.main === null ? null : typeof body.main === 'string' ? body.main : (v.fail('main', 'must be a photo URL or null'), null);
      v.done();
      const product = productRepo.getById(id);
      if (!product) throw new NotFoundError('Product');
      const known = new Set(product.allImages);
      for (const u of [...hidden, ...(main ? [main] : [])]) if (!known.has(u)) v.fail('hidden', 'contains a photo that is not in the supplier gallery');
      if (main && hidden.includes(main)) v.fail('main', 'cannot be a hidden photo');
      if (product.allImages.length && product.allImages.every((u) => hidden.includes(u))) v.fail('hidden', 'at least one photo must stay selected');
      v.done();
      const updated = productRepo.setImagePrefs(id, { hidden, main });
      return { body: { images: updated.images, allImages: updated.allImages, imagePrefs: updated.imagePrefs } };
    },

    setLive: setLiveHandler,
    setTikTokLive: ({ params, body }) => setLiveHandler({ params, body: { ...body, marketplace: 'tiktok' } }),

    listCategories() { return { body: { items: productRepo.categories() } }; },

    calculatePricing({ body }) {
      const v = createValidator();
      const b = body && typeof body === 'object' ? body : {};
      const input = {
        supplierPrice: v.num(b.supplierPrice, 'supplierPrice', { min: 0, required: true }),
        packingFee: v.num(b.packingFee, 'packingFee', { min: 0, def: config.pricing.packingFee }),
        additionalCosts: v.num(b.additionalCosts, 'additionalCosts', { min: 0, def: 0 }),
        markupPct: v.num(b.markupPct, 'markupPct', { min: MARKUP_RANGE.min, max: MARKUP_RANGE.max, def: config.pricing.markupPct }),
        marketplaceFeePct: v.num(b.marketplaceFeePct, 'marketplaceFeePct', { min: 0, max: 50, def: config.pricing.marketplaceFeePct }),
        roundUpTo: v.num(b.roundUpTo, 'roundUpTo', { min: 0, def: 0 }),
      };
      v.done();
      return { body: { input, result: calculatePricing(input) } };
    },

    supplierStatus() {
      return { body: { connection: connector.status(), import: importer.status(), latestJob: importRepo.latest() } };
    },

    async supplierConnect({ body }) {
      const v = createValidator();
      const confirmLoggedIn = v.bool(body?.confirmLoggedIn, 'confirmLoggedIn', false);
      v.done();
      return { body: { connection: await connector.connect({ confirmLoggedIn }) } };
    },

    async supplierDisconnect() { return { body: { connection: await connector.disconnect() } }; },

    supplierImport({ body }) {
      const v = createValidator();
      const b = body && typeof body === 'object' ? body : {};
      const categoryName = v.str(b.categoryName, 'categoryName', { max: 100, required: true });
      const categoryUrl = v.str(b.categoryUrl, 'categoryUrl', { max: 500 });
      const limit = v.int(b.limit, 'limit', { min: 1, max: config.supplier.importLimitMax, def: config.supplier.importLimitMax });
      if (categoryUrl && config.supplier.origin) {
        try { if (new URL(categoryUrl).origin !== config.supplier.origin) v.fail('categoryUrl', `must be on ${config.supplier.origin}`); }
        catch { v.fail('categoryUrl', 'must be a valid URL'); }
      }
      v.done();
      const missing = missingSelectors(getSelectors());
      if (missing.length) throw new AppError(422, 'SELECTORS_NOT_CONFIGURED', 'The product selectors have not been configured from the real supplier pages yet.', { missing });
      connector.getSource(); // throws NOT_CONNECTED (409) when the owner has not logged in
      return { status: 202, body: { job: importer.start({ categoryName, categoryUrl, limit }) } };
    },

    exportCategories() { return { body: needExporter().categories() }; },

    exportRequirements({ query }) {
      const v = createValidator();
      const category = v.str(query.category, 'category', { max: 300, required: true });
      v.done();
      return { body: needExporter().requirements(category) };
    },

    exportSuggest({ body }) {
      const v = createValidator();
      const ids = idList(v, 'productIds', body?.productIds);
      v.done();
      return { body: { items: needExporter().suggest(ids) } };
    },

    exportShopeeCategories() { return { body: needShopee().categories() }; },

    exportShopeeSuggest({ body }) {
      const v = createValidator();
      const ids = idList(v, 'productIds', body?.productIds);
      v.done();
      return { body: { items: needShopee().suggest(ids) } };
    },

    /** Returns { file } instead of { body }: app.js sends it as a download. Defaults come from the saved settings. */
    exportTikTok({ body }) {
      const v = createValidator();
      const b = body && typeof body === 'object' ? body : {};
      const saved = settingsRepo.get();
      const rawItems = Array.isArray(b.items) ? b.items : [];
      if (!rawItems.length) v.fail('items', 'must be a non-empty list');
      if (rawItems.length > 100) v.fail('items', 'at most 100 products per export');
      const items = rawItems.slice(0, 100).map((it, i) => ({
        productId: v.int(it?.productId, `items[${i}].productId`, { min: 1, required: true }),
        category: v.str(it?.category, `items[${i}].category`, { max: 300, required: true }),
        properties: it?.properties && typeof it.properties === 'object' ? it.properties : undefined,
      }));
      const s = b.settings && typeof b.settings === 'object' ? b.settings : {};
      const pr = s.pricing && typeof s.pricing === 'object' ? s.pricing : {};
      const dd = s.defaultDimensions && typeof s.defaultDimensions === 'object' ? s.defaultDimensions : null;
      const base = settingsRepo.pricingFor('tiktok');
      const settings = {
        quantity: v.int(s.quantity, 'settings.quantity', { min: 0, max: 999999, def: saved.tiktok.quantity }),
        shippingInsurance: v.str(s.shippingInsurance, 'settings.shippingInsurance', { max: 40, def: saved.tiktok.shippingInsurance }),
        defaultWeightGrams: v.int(s.defaultWeightGrams, 'settings.defaultWeightGrams', { min: 1, max: 1000000, def: saved.tiktok.defaultWeightGrams ?? undefined }),
        defaultDimensions: dd ? { length: v.num(dd.length, 'settings.defaultDimensions.length', { min: 0.1, max: 1000 }), width: v.num(dd.width, 'settings.defaultDimensions.width', { min: 0.1, max: 1000 }), height: v.num(dd.height, 'settings.defaultDimensions.height', { min: 0.1, max: 1000 }) } : undefined,
        properties: s.properties && typeof s.properties === 'object' ? s.properties : undefined,
        pricing: {
          packingFee: v.num(pr.packingFee, 'settings.pricing.packingFee', { min: 0, def: base.packingFee }),
          markupPct: v.num(pr.markupPct, 'settings.pricing.markupPct', { min: MARKUP_RANGE.min, max: MARKUP_RANGE.max, def: base.markupPct }),
          marketplaceFeePct: v.num(pr.marketplaceFeePct, 'settings.pricing.marketplaceFeePct', { min: 0, max: 50, def: base.marketplaceFeePct }),
        },
        rules: rulesRepo.list(),
      };
      v.done();
      const out = needExporter().build({ items, settings });
      productRepo.recordExports(out.records, { fileName: out.file.name, marketplace: 'tiktok' });
      return { file: out.file, summary: out.summary };
    },

    exportShopee({ body }) {
      const v = createValidator();
      const b = body && typeof body === 'object' ? body : {};
      const saved = settingsRepo.get();
      const rawItems = Array.isArray(b.items) ? b.items : [];
      if (!rawItems.length) v.fail('items', 'must be a non-empty list');
      if (rawItems.length > 100) v.fail('items', 'at most 100 products per export');
      const items = rawItems.slice(0, 100).map((it, i) => ({
        productId: v.int(it?.productId, `items[${i}].productId`, { min: 1, required: true }),
        category: v.str(it?.category, `items[${i}].category`, { max: 20, def: '' }),
      }));
      const s = b.settings && typeof b.settings === 'object' ? b.settings : {};
      const base = settingsRepo.pricingFor('shopee');
      const settings = {
        quantity: v.int(s.quantity, 'settings.quantity', { min: 0, max: 10000000, def: saved.shopee.quantity }),
        defaultWeightGrams: v.int(s.defaultWeightGrams, 'settings.defaultWeightGrams', { min: 1, max: 1000000, def: saved.shopee.defaultWeightGrams ?? undefined }),
        weightUnit: saved.shopee.weightUnit,
        channels: saved.shopee.channels,
        pricing: base,
        rules: rulesRepo.list(),
      };
      v.done();
      const out = needShopee().build({ items, settings });
      productRepo.recordExports(out.records, { fileName: out.file.name, marketplace: 'shopee' });
      return { file: out.file, summary: out.summary };
    },

    getSettings() {
      const shopeeTpl = shopee?.categories ? (() => { try { return shopee.categories(); } catch { return null; } })() : null;
      return {
        body: {
          settings: settingsRepo.get(),
          meta: {
            markupRange: MARKUP_RANGE,
            tiktokInsurance: ['Opsional', 'Wajib'],
            shopeeChannels: shopeeTpl?.channels ?? [],
            shopeeTemplate: shopeeTpl?.template ?? null,
          },
        },
      };
    },

    updateSettings({ body }) {
      const v = createValidator();
      const b = body && typeof body === 'object' ? body : {};
      const patch = {};
      const has = (o, k) => o && typeof o === 'object' && o[k] !== undefined;
      const sec = (name) => (b[name] && typeof b[name] === 'object' ? b[name] : null);
      const pricing = sec('pricing');
      if (pricing) {
        patch.pricing = {};
        if (has(pricing, 'packingFee')) patch.pricing.packingFee = v.num(pricing.packingFee, 'pricing.packingFee', { min: 0, max: 1000000 });
        for (const mp of ['tiktok', 'shopee']) {
          const m = pricing[mp];
          if (!m || typeof m !== 'object') continue;
          patch.pricing[mp] = {};
          if (has(m, 'markupPct')) patch.pricing[mp].markupPct = v.num(m.markupPct, `pricing.${mp}.markupPct`, { min: MARKUP_RANGE.min, max: MARKUP_RANGE.max });
          if (has(m, 'marketplaceFeePct')) patch.pricing[mp].marketplaceFeePct = v.num(m.marketplaceFeePct, `pricing.${mp}.marketplaceFeePct`, { min: 0, max: 50 });
        }
      }
      const weight = (o, field) => (o.defaultWeightGrams === null ? null : v.int(o.defaultWeightGrams, field, { min: 1, max: 1000000 }));
      const tk = sec('tiktok');
      if (tk) {
        patch.tiktok = {};
        if (has(tk, 'quantity')) patch.tiktok.quantity = v.int(tk.quantity, 'tiktok.quantity', { min: 0, max: 999999 });
        if (has(tk, 'shippingInsurance')) patch.tiktok.shippingInsurance = v.oneOf(tk.shippingInsurance, 'tiktok.shippingInsurance', ['Opsional', 'Wajib']);
        if (has(tk, 'defaultWeightGrams')) patch.tiktok.defaultWeightGrams = weight(tk, 'tiktok.defaultWeightGrams');
      }
      const sp = sec('shopee');
      if (sp) {
        patch.shopee = {};
        if (has(sp, 'quantity')) patch.shopee.quantity = v.int(sp.quantity, 'shopee.quantity', { min: 0, max: 10000000 });
        if (has(sp, 'defaultWeightGrams')) patch.shopee.defaultWeightGrams = weight(sp, 'shopee.defaultWeightGrams');
        if (has(sp, 'weightUnit')) patch.shopee.weightUnit = v.oneOf(sp.weightUnit, 'shopee.weightUnit', ['gram', 'kg']);
        if (sp.channels && typeof sp.channels === 'object') {
          patch.shopee.channels = {};
          for (const [id, val] of Object.entries(sp.channels)) {
            if (!/^\d{1,6}$/.test(id)) { v.fail('shopee.channels', `"${id}" is not a channel id`); continue; }
            if (val !== null && !CHANNEL_VALUES.includes(val)) { v.fail(`shopee.channels.${id}`, `must be ${CHANNEL_VALUES.join(' or ')}`); continue; }
            patch.shopee.channels[id] = val;
          }
        }
      }
      v.done();
      return { body: { settings: settingsRepo.update(patch) } };
    },

    /** Always answers 200 with the state: the UI shows "Ollama not running" instead of an error page. */
    async aiHealth() { return { body: await ai.health() }; },

    async aiChat({ body }) {
      const v = createValidator();
      const b = body && typeof body === 'object' ? body : {};
      const max = config.ai.maxMessageChars;
      const message = v.str(b.message, 'message', { max, required: true });
      if (message === '') v.fail('message', 'is required (a blank message is not allowed)'); // whitespace-only is trimmed to ''
      let history = [];
      if (b.history !== undefined) {
        if (!Array.isArray(b.history) || b.history.length > 20) v.fail('history', 'must be a list of at most 20 messages');
        else {
          history = b.history.map((h, i) => {
            const role = v.oneOf(h?.role, `history[${i}].role`, ['user', 'assistant'], undefined);
            if (!role) v.fail(`history[${i}].role`, 'must be "user" or "assistant"');
            return { role, content: v.str(h?.content, `history[${i}].content`, { max, required: true }) };
          });
        }
      }
      v.done();
      return { body: await ai.chat({ message, history }) };
    },

    listPricingRules() { return { body: { rules: rulesRepo.list() } }; },

    createPricingRule({ body }) {
      const { rule } = parseRuleBody(body);
      return { status: 201, body: { rule: rulesRepo.create(rule) } };
    },

    updatePricingRule({ params, body }) {
      const { id, rule } = parseRuleBody(body, params.id);
      const updated = rulesRepo.update(id, rule);
      if (!updated) throw new NotFoundError('Rule');
      return { body: { rule: updated } };
    },

    deletePricingRule({ params }) {
      const v = createValidator();
      const id = v.int(params.id, 'id', { min: 1, required: true });
      v.done();
      if (!rulesRepo.remove(id)) throw new NotFoundError('Rule');
      return { body: { deleted: true } };
    },

    movePricingRule({ params, body }) {
      const v = createValidator();
      const id = v.int(params.id, 'id', { min: 1, required: true });
      const direction = v.oneOf(body?.direction, 'direction', ['up', 'down'], undefined);
      if (!direction) v.fail('direction', 'must be "up" or "down"');
      v.done();
      if (!rulesRepo.move(id, direction)) throw new NotFoundError('Rule');
      return { body: { rules: rulesRepo.list() } };
    },

    async getIntegrations() {
      let dbOk = true;
      let products = 0;
      try { products = productRepo.count(); } catch { dbOk = false; }

      let tkTemplates = [];
      let tkCategories = 0;
      if (tiktok?.categories) {
        try {
          const tk = tiktok.categories();
          tkTemplates = tk.templates || [];
          tkCategories = tk.categories?.length ?? 0;
        } catch { /* no templates */ }
      }

      let sp = { template: null, categoryCount: 0, channelsTotal: 0, channelsChosen: 0 };
      if (shopee?.categories) {
        try {
          const c = shopee.categories();
          const savedChannels = settingsRepo.get().shopee?.channels || {};
          const chosen = (c.channels || []).filter((ch) => CHANNEL_VALUES.includes(savedChannels[ch.id])).length;
          sp = { template: c.template ?? null, categoryCount: c.categories?.length ?? 0, channelsTotal: c.channels?.length ?? 0, channelsChosen: chosen };
        } catch { /* no template */ }
      }

      const rules = rulesRepo.list();
      return {
        body: {
          database: { ok: dbOk, products },
          supplier: { configured: !!config.supplier.baseUrl, connection: connector.status(), latestJob: importRepo.latest() },
          tiktok: { templates: tkTemplates, categoryCount: tkCategories },
          shopee: sp,
          rules: { total: rules.length, enabled: rules.filter((r) => r.enabled).length },
          marketplaceApi: { tiktok: 'not_connected', shopee: 'not_connected' },
          ai: await ai.health(),
        },
      };
    },

    importStatus() { return { body: { job: importer.status(), latestJob: importRepo.latest() } }; },
    importCancel() { return { status: 202, body: { job: importer.cancel() } }; },
  };
}
