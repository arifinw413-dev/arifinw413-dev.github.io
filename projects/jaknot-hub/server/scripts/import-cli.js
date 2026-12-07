// Guided import through the running API (start the server first: npm run dev).
//   npm run import -- --limit 5 --name "Elektronik"
// Options: --limit N (1-100, default 5) · --name "label" · --url <category URL on the supplier site> · --port 3001
import readline from 'node:readline/promises';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const port = opt('port', process.env.PORT || '3001');
const limit = Number(opt('limit', '5'));
const name = opt('name', 'Elektronik');
const url = opt('url');
const base = `http://127.0.0.1:${port}/api`;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => rl.question(q);

async function api(method, path, body) {
  let res;
  try { res = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); }
  catch { console.error(`\nCannot reach the server at ${base}. Start it first: npm run dev`); process.exit(1); }
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}
const fail = (r, what) => { console.error(`\n${what} failed (HTTP ${r.status}): ${r.json?.error?.code || ''} ${r.json?.error?.message || ''}`); if (r.json?.error?.details) console.error(JSON.stringify(r.json.error.details)); process.exit(1); };

if (!Number.isInteger(limit) || limit < 1 || limit > 100) { console.error('--limit must be a whole number from 1 to 100'); process.exit(1); }
const health = await api('GET', '/health'); if (health.status !== 200) fail(health, 'Health check');
const st = await api('GET', '/supplier/status');
if (!st.json.connection.supplierConfigured) { console.error('Set SUPPLIER_BASE_URL in server/.env and restart the server.'); process.exit(1); }
if (!st.json.connection.selectorsConfigured) { console.error('Selectors are incomplete:', st.json.connection.missingSelectors.join(', ')); process.exit(1); }

let c = await api('POST', '/supplier/connect', {}); if (c.status !== 200) fail(c, 'Connect');
if (c.json.connection.state !== 'connected') {
  console.log('\nA browser window opened on the supplier site. Log in there yourself.');
  for (;;) {
    await ask('Press Enter once you are logged in... ');
    c = await api('POST', '/supplier/connect', { confirmLoggedIn: true });
    if (c.status === 200) break;
    if (c.json?.error?.code === 'LOGIN_NOT_DETECTED') { console.log(c.json.error.message); continue; }
    fail(c, 'Confirm login');
  }
}
if (!url) await ask('\nIn that window, open the product category page you want, wait for the products to load, then press Enter... ');

const job = await api('POST', '/supplier/import', { categoryName: name, limit, ...(url ? { categoryUrl: url } : {}) });
if (job.status !== 202) fail(job, 'Start import');
console.log(`\nImport started (limit ${limit}). Press Ctrl+C to cancel.\n`);
process.on('SIGINT', async () => { console.log('\nCancelling...'); await api('POST', '/supplier/import/cancel'); });

let s;
for (;;) {
  await new Promise((r) => setTimeout(r, 2000));
  s = (await api('GET', '/supplier/import/status')).json.job;
  process.stdout.write(`\r[${s.status}] page ${s.page} · new ${s.created} · updated ${s.updated} · unchanged ${s.unchanged} · skipped ${s.skipped} · errors ${s.errors.length}   `);
  if (s.status !== 'running') break;
}
console.log(`\n\nFinished: ${s.status}${s.stopReason ? ` (${s.stopReason})` : ''}`);
for (const e of s.errors.slice(0, 5)) console.log(` - ${e.item}: ${e.error}`);
const list = await api('GET', '/products?pageSize=3&sort=newest');
console.log(`\nProducts in database: ${list.json.pagination?.total ?? '?'}. Newest:`);
for (const p of list.json.items || []) console.log(` - ${p.supplierSku} | ${p.name.slice(0, 50)} | Rp ${p.supplierPrice} | ${p.brand} | ${p.weight ?? '-'} g | ${p.availability ?? '?'} | specs: ${Object.keys(p.specifications).length}`);
rl.close();
