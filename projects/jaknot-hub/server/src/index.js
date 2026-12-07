import { buildConfig } from './config.js';
import { createLogger } from './lib/logger.js';
import { openDatabase, migrate } from './db/index.js';
import { createProductRepo } from './db/productRepo.js';
import { createImportRepo } from './db/importRepo.js';
import { loadSelectors } from './supplier/selectors.js';
import { PlaywrightSource } from './supplier/playwrightSource.js';
import { createConnectorManager } from './supplier/connectorManager.js';
import { createImportManager } from './supplier/importJob.js';
import { createTemplateLibrary } from './export/tiktokTemplate.js';
import { createTikTokExporter } from './export/tiktokExport.js';
import { createShopeeLibrary } from './export/shopeeTemplate.js';
import { createShopeeExporter } from './export/shopeeExport.js';
import { createSettingsRepo } from './db/settingsRepo.js';
import { createRulesRepo } from './db/rulesRepo.js';
import { createOllamaClient } from './ai/ollamaClient.js';
import { createAiService } from './ai/aiService.js';
import { createApp } from './app.js';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) { console.error(`Node.js 22.13+ is required (found ${process.versions.node}).`); process.exit(1); }

const config = buildConfig();
const logger = createLogger({ level: config.logLevel });
const db = await openDatabase(config.databasePath);
const applied = migrate(db);
if (applied.length) logger.info('migrations applied', { applied });

const productRepo = createProductRepo(db);
const importRepo = createImportRepo(db);
importRepo.markStaleRunningAsFailed();

// Re-read on every use so selectors can be edited without restarting the browser session.
const getSelectors = () => loadSelectors(config.supplier.selectorsFile).config;

const connector = createConnectorManager({
  config, getSelectors, productRepo, logger,
  createSource: ({ onClose }) => new PlaywrightSource({
    baseUrl: config.supplier.baseUrl, profileDir: config.supplier.profileDir, getSelectors,
    delayMs: config.supplier.requestDelayMs, respectRobots: config.supplier.respectRobots, headless: config.supplier.headless, logger, onClose,
  }),
});
const importer = createImportManager({
  productRepo, importRepo, getSource: () => connector.getSource(), getSelectors,
  limitMax: config.supplier.importLimitMax, maxPages: config.supplier.maxPages, logger,
});

const tiktok = createTikTokExporter({ library: createTemplateLibrary(config.tiktok.templatesDir), productRepo, config });
const shopee = createShopeeExporter({ library: createShopeeLibrary(config.tiktok.templatesDir), productRepo });
const settingsRepo = createSettingsRepo(db, config);
const rulesRepo = createRulesRepo(db);
// Local AI analyst: read-only, and Ollama is only contacted when a request arrives (never at startup).
const ai = createAiService({ client: createOllamaClient(config.ai), productRepo, settingsRepo });
const app = createApp({ config, db, productRepo, importRepo, connector, importer, getSelectors, tiktok, shopee, settingsRepo, rulesRepo, ai, logger });
const server = app.listen(config.port, config.host, () => logger.info('JAKNOT HUB API listening', { url: `http://${config.host}:${config.port}`, database: config.databasePath, supplierConfigured: !!config.supplier.baseUrl }));

const shutdown = async (sig) => {
  logger.info('shutting down', { sig });
  server.close();
  try { await connector.disconnect(); } catch { /* ignore */ }
  db.close();
  process.exit(0);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
