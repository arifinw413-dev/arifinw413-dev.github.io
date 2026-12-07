# JAKNOT HUB server (Phase 2)

Express API + SQLite + Playwright connector for **authorised, manual-login** access to JakartaNotebook.
Requires **Node.js 22.13+** (uses the built-in `node:sqlite`, so there is no native module to compile).

## Setup
    cd server
    npm install
    npm run playwright:install        # downloads Chromium once
    cp .env.example .env              # then set SUPPLIER_BASE_URL (the official address you may use)
    npm run dev                       # http://127.0.0.1:3001  ->  GET /api/health
    npm test

## How the supplier connector works
1. `POST /api/supplier/connect` opens a Chromium window with a dedicated profile (`data/browser-profile`).
2. **You** log in there. The app never sees your password and never returns cookies or tokens.
3. `POST /api/supplier/connect {"confirmLoggedIn": true}` marks the session ready
   (verified by a login selector if you configured one, otherwise by your confirmation).
4. Browse to an electronics category page in that window, then
   `POST /api/supplier/import {"categoryName":"Mouse","limit":100}` imports from the page you are on
   (or pass `categoryUrl`, which must be on the supplier origin). Max 100 products per run.
5. `GET /api/supplier/import/status` for progress, `POST /api/supplier/import/cancel` to stop.

Safety behaviour: same-origin navigation only; robots.txt respected (`SUPPLIER_RESPECT_ROBOTS`); at least 1 s (default 4 s)
between page loads; the importer **stops** on HTTP 401/403/429, on CAPTCHA/challenge frames and on robots disallow.
It never solves, bypasses or retries around them.

## Selectors
`config/supplier.selectors.json` was filled from two real inspection reports (a category listing and a product page):
- Listing: schema.org `Product` JSON-LD embedded in the page (name, SKU, brand, price, image, URL, availability). No CSS class names are used (the site's classes are auto-generated).
- Pagination: the `?page=N` URL parameter.
- Detail page (optional, `detail.enabled`): weight and package dimensions by their visible labels, specifications from the spec table.
- Not available on the site: stock **quantity** (only in stock / out of stock, stored as `availability`, quantity stays empty) and a photo gallery (one thumbnail per product).

If the site changes, re-run `npm run supplier:inspect` (listing page, then one product page) and update the file. It is re-read on every request.

## First real import: start SMALL
    npm run dev                       # terminal 1
    npm run import -- --limit 5       # terminal 2: guided, you log in and open the category yourself
Check the printed products (price, brand, weight in grams, specs). Compare 2-3 of them with the website, including the price **as you see it logged in**.
Only then try `--limit 20`, and finally `--limit 100`. To start over, stop the server and delete `data/jaknot.sqlite`.

## API
GET /api/health · GET /api/products · GET /api/products/:id · GET /api/categories · POST /api/pricing/calculate ·
GET /api/supplier/status · POST /api/supplier/connect · POST /api/supplier/disconnect · POST /api/supplier/import ·
POST /api/supplier/import/cancel · GET /api/supplier/import/status

Pricing rules live in `../shared/pricing.js`, used by both this server and the React app. The API accepts markup 25-30% only.
