// Opens the dedicated browser profile so the OWNER can look at the real pages, then writes a structure report.
//   npm --prefix server run supplier:inspect
// 1) log in by hand, 2) browse to an authorised category page (and click "next page" once or twice),
// 3) come back to this terminal and press Enter. Share the report file (it contains no cookies or credentials).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { buildConfig } from '../src/config.js';
import { PlaywrightSource } from '../src/supplier/playwrightSource.js';
import { inspectPage, attachNetworkCollector } from '../src/supplier/inspect.js';

const config = buildConfig();
if (!config.supplier.baseUrl) { console.error('Set SUPPLIER_BASE_URL in server/.env first.'); process.exit(1); }

const source = new PlaywrightSource({ baseUrl: config.supplier.baseUrl, profileDir: config.supplier.profileDir, getSelectors: () => null, delayMs: config.supplier.requestDelayMs, respectRobots: config.supplier.respectRobots });
await source.launch();
const networkLog = attachNetworkCollector(source.context);
try { await source.openBase(); } catch (e) { console.error('Could not open the supplier site:', e.message); await source.close(); process.exit(1); }

console.log('\nA browser window opened.\n  1. Log in to JakartaNotebook yourself.\n  2. Open an electronics category page you are authorised to use.\n  3. Return here and press Enter.\n');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
await rl.question('Press Enter when the category listing page is showing... ');
rl.close();

const report = { listing: await inspectPage(source.page) };

console.log('\nNow open ONE product detail page (click any product in the same window), wait until it has fully loaded,');
const rl2 = readline.createInterface({ input: process.stdin, output: process.stdout });
const ans = await rl2.question('then press Enter here (or type "skip" + Enter to skip the detail page)... ');
rl2.close();
if (ans.trim().toLowerCase() !== 'skip') report.detail = await inspectPage(source.page);
report.observedDataRequests = networkLog().filter((r) => { try { return new URL(r.url).hostname.endsWith(new URL(config.supplier.baseUrl).hostname.replace(/^www\./, '')); } catch { return false; } });
const dir = path.join(config.root, 'data', 'inspection'); fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `inspection-${Date.now()}.json`);
fs.writeFileSync(file, JSON.stringify(report, null, 2));
console.log(`\nReport written: ${file}\nProduct-card groups found: ${report.listing.productCardCandidates.length}. Detail page captured: ${report.detail ? 'yes' : 'no'}. Review it before sharing; it contains no cookies, storage or credentials.`);
await source.close();
