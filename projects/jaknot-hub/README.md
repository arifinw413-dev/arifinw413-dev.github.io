# JAKNOT HUB (frontend, demo mode)

Dropshipping automation dashboard (JakartaNotebook -> Shopee). React + Vite + JavaScript + Tailwind CSS.
All data is mocked. Nothing is connected to JakartaNotebook or Shopee; the UI says DEMO everywhere.

## Run
    npm install
    npm run dev        # http://localhost:5173
    npm run build
    npm test           # pricing / catalog / format / data unit tests (Node test runner, no extra deps)

## Live data (Phase 4)
Run two terminals:

    cd server && npm run dev        # backend on http://127.0.0.1:3001
    npm run dev                     # frontend on http://localhost:5173 (proxies /api to the backend)

The Supplier Catalog page detects the backend automatically:
- **Backend online** -> real imported products, the Supplier Connection panel (Connect, login status, Start Import, progress, Cancel, last sync).
- **Backend offline** -> demo data, plus a card explaining how to start the backend.
Set `VITE_USE_MOCK_SERVICES=true` to force demo data. The Dashboard still shows mock figures; Shopee is not connected (use Seller Centre mass upload for now).

## My Products and Inventory Sync
- **My Products** (`/products`): every product you exported to TikTok Shop / Tokopedia, with its status (Exported / Live), the price and category in the file, supplier cost then vs now, and an estimated margin. "Mark live" confirms a product really went on sale.
- **Inventory Sync** (`/inventory`): what changed at the supplier since your exports: sold out (pause), cost up (raise price, with a suggested price), cost down. "Mark handled" hides a change until the supplier changes it again (kept in this browser), and "Copy to-do list" gives a spreadsheet-ready list.
- Changes only appear after you import the same category again. Nothing is changed on any marketplace automatically.
- Margins are estimates (packing Rp3.000, fee 6,5%); the app cannot see the real marketplace fee or price.

## Backend (Phase 2)
See `server/README.md` (Node 22.13+, separate `npm install` inside `server/`).

## Structure
- src/utils/pricing.js     pricing engine (pure, tested). Never put price maths in components.
- src/utils/catalog.js     filter / sort / paginate / selection rules (pure, tested)
- src/data/                centralized mock data (products, dashboard, navigation, notifications)
- src/services/            mock service layer + Axios instance, shaped for future backend endpoints
- src/hooks/               useCatalog, useProductPricing, usePublish, useAsync ...
- src/components/{common,layout,dashboard,products,pricing}, src/pages, src/layouts, src/routes

## Going live later
Replace the bodies in src/services/*.js with calls to `http` (src/services/http.js).
Supplier / Shopee credentials must stay on the backend: never put them in a VITE_ variable.
