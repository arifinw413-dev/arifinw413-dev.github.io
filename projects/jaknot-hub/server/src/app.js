import express from 'express';
import { createHandlers } from './handlers.js';
import { AppError } from './lib/errors.js';

export function createApp(deps) {
  const { config, logger } = deps;
  const h = createHandlers(deps);
  const app = express();
  app.disable('x-powered-by');

  // Only answer requests addressed to this machine (blocks DNS-rebinding style access to the local API).
  const allowedHosts = new Set([`localhost:${config.port}`, `127.0.0.1:${config.port}`, `[::1]:${config.port}`]);
  app.use((req, res, next) => (allowedHosts.has(req.headers.host) || config.env === 'test' ? next() : next(new AppError(421, 'BAD_HOST', 'Unexpected Host header'))));

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && config.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(origin && config.corsOrigins.includes(origin) ? 204 : 403);
    return next();
  });

  app.use(express.json({ limit: '50kb' }));
  app.use((req, res, next) => {
    const t = Date.now();
    res.on('finish', () => logger.info('request', { method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - t }));
    next();
  });

  const wrap = (fn) => async (req, res, next) => {
    try {
      const out = await fn({ query: req.query, params: req.params, body: req.body });
      if (out.file) {
        res.status(200)
          .set({ 'Content-Type': out.file.mime, 'Content-Disposition': `attachment; filename="${out.file.name}"`, 'Access-Control-Expose-Headers': 'Content-Disposition', 'Cache-Control': 'no-store' })
          .send(out.file.buffer);
        return;
      }
      res.status(out.status || 200).json(out.body);
    } catch (e) { next(e); }
  };

  app.get('/api/health', wrap(h.health));
  app.get('/api/products', wrap(h.listProducts));
  app.get('/api/products/stats', wrap(h.productStats)); // must stay before /:id
  app.get('/api/products/:id', wrap(h.getProduct));
  app.put('/api/products/:id/images', wrap(h.setProductImages));
  app.post('/api/products/:id/tiktok-live', wrap(h.setTikTokLive));
  app.post('/api/products/:id/live', wrap(h.setLive));
  app.get('/api/settings', wrap(h.getSettings));
  app.put('/api/settings', wrap(h.updateSettings));
  app.get('/api/rules', wrap(h.listPricingRules));
  app.post('/api/rules', wrap(h.createPricingRule));
  app.put('/api/rules/:id', wrap(h.updatePricingRule));
  app.delete('/api/rules/:id', wrap(h.deletePricingRule));
  app.post('/api/rules/:id/move', wrap(h.movePricingRule));
  app.get('/api/integrations', wrap(h.getIntegrations));
  app.get('/api/export/shopee/categories', wrap(h.exportShopeeCategories));
  app.post('/api/export/shopee/suggest', wrap(h.exportShopeeSuggest));
  app.post('/api/export/shopee', wrap(h.exportShopee));
  app.get('/api/categories', wrap(h.listCategories));
  app.post('/api/pricing/calculate', wrap(h.calculatePricing));
  app.get('/api/export/tiktok/categories', wrap(h.exportCategories));
  app.get('/api/export/tiktok/requirements', wrap(h.exportRequirements));
  app.post('/api/export/tiktok/suggest', wrap(h.exportSuggest));
  app.post('/api/export/tiktok', wrap(h.exportTikTok));
  app.get('/api/ai/health', wrap(h.aiHealth));
  app.post('/api/ai/chat', wrap(h.aiChat));
  app.get('/api/supplier/status', wrap(h.supplierStatus));
  app.post('/api/supplier/connect', wrap(h.supplierConnect));
  app.post('/api/supplier/disconnect', wrap(h.supplierDisconnect));
  app.post('/api/supplier/import', wrap(h.supplierImport));
  app.post('/api/supplier/import/cancel', wrap(h.importCancel));
  app.get('/api/supplier/import/status', wrap(h.importStatus));

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const known = err instanceof AppError;
    // body-parser errors carry their own 4xx status (400 bad JSON, 413 too large); anything else is a 500.
    const status = known ? err.status : err.status >= 400 && err.status < 500 ? err.status : 500;
    const code = known ? err.code : err.type === 'entity.parse.failed' ? 'BAD_JSON' : err.type === 'entity.too.large' ? 'PAYLOAD_TOO_LARGE' : status < 500 ? 'BAD_REQUEST' : 'INTERNAL_ERROR';
    if (status >= 500) logger.error('unhandled error', { message: err.message, stack: config.env === 'production' ? undefined : err.stack });
    res.status(status).json({ error: { code, message: known || status < 500 ? err.message : 'Internal server error', ...(known && err.details ? { details: err.details } : {}) } });
  });
  return app;
}
