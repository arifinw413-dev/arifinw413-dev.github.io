/**
 * Read-only structure report of the page the owner is looking at. It records NO cookies, storage, headers
 * or request bodies; query-string values and token-like attributes are masked. Its output is meant to be
 * reviewed by the owner and used to fill config/supplier.selectors.json by hand. Selector guesses are
 * hints only and must be verified in the browser before use.
 */
export function maskUrl(u) {
  try { const x = new URL(u); const q = [...x.searchParams.keys()].map((k) => `${k}=…`).join('&'); return x.origin + x.pathname + (q ? `?${q}` : ''); } catch { return String(u).slice(0, 120); }
}

export function attachNetworkCollector(context, limit = 60) {
  const seen = new Map();
  context.on('requestfinished', async (req) => {
    try {
      const type = req.resourceType();
      if (type !== 'xhr' && type !== 'fetch') return;
      const res = await req.response();
      const key = `${req.method()} ${maskUrl(req.url())}`;
      if (!seen.has(key) && seen.size < limit) seen.set(key, { method: req.method(), url: maskUrl(req.url()), status: res?.status(), contentType: res?.headers()['content-type'] || null });
    } catch { /* ignore */ }
  });
  return () => [...seen.values()];
}

export async function inspectPage(page) {
  const report = await page.evaluate(() => {
    const SENSITIVE = /token|session|csrf|auth|nonce|key|secret|pass/i;
    const priceRe = /(rp\.?|idr)\s*\d[\d.,]*/i;
    const cssPath = (el) => {
      const parts = [];
      for (let n = el; n && n.nodeType === 1 && parts.length < 5; n = n.parentElement) {
        const cls = [...n.classList].slice(0, 2).map((c) => '.' + CSS.escape(c)).join('');
        parts.unshift(n.tagName.toLowerCase() + (n.id ? '#' + CSS.escape(n.id) : '') + cls);
      }
      return parts.join(' > ');
    };
    const snippet = (el, max = 1400) => {
      const c = el.cloneNode(true);
      c.querySelectorAll('script,style,noscript,svg').forEach((n) => n.remove());
      for (const n of [c, ...c.querySelectorAll('*')]) {
        for (const a of [...n.attributes]) {
          if (SENSITIVE.test(a.name) || (a.name.startsWith('data-') && a.value.length > 40)) n.setAttribute(a.name, '[redacted]');
          else if ((a.name === 'href' || a.name === 'src') && a.value.includes('?')) n.setAttribute(a.name, a.value.split('?')[0] + '?…');
        }
      }
      return c.outerHTML.replace(/\s+/g, ' ').slice(0, max);
    };

    // Repeated sibling groups that look like product cards (have a price, an image and a link).
    const groups = [];
    for (const parent of document.querySelectorAll('body *')) {
      const kids = [...parent.children];
      if (kids.length < 6) continue;
      const bySig = new Map();
      for (const k of kids) { const sig = k.tagName + '|' + [...k.classList].sort().join('.'); (bySig.get(sig) || bySig.set(sig, []).get(sig)).push(k); }
      for (const [sig, els] of bySig) {
        if (els.length < 6) continue;
        const price = els.filter((e) => priceRe.test(e.innerText || '')).length / els.length;
        const img = els.filter((e) => e.querySelector('img')).length / els.length;
        const link = els.filter((e) => e.querySelector('a[href]')).length / els.length;
        const score = price * 3 + img + link;
        if (price > 0.5) groups.push({ score, count: els.length, parent: cssPath(parent), signature: sig, selectorHint: els[0].tagName.toLowerCase() + [...els[0].classList].map((c) => '.' + CSS.escape(c)).join(''), withPrice: +price.toFixed(2), withImage: +img.toFixed(2), withLink: +link.toFixed(2), samples: els.slice(0, 1).map((e) => snippet(e, 9000)) });
      }
    }
    groups.sort((a, b) => b.score - a.score);

    const pagTextRe = /^(\d{1,3}|next|selanjutnya|berikutnya|lanjut|›|»|>|muat lebih.*|load more|lihat lebih.*|tampilkan lebih.*)$/i;
    const pagination = [...document.querySelectorAll('a[rel~=next], [aria-label*=next i], [aria-label*=selanjutnya i], [aria-label*=page i], [aria-label*=halaman i], a[href*="page="], a[href*="/page/"], a, button, [role=button]')]
      .filter((e) => e.matches('a[rel~=next], [aria-label*=next i], [aria-label*=selanjutnya i], [aria-label*=page i], [aria-label*=halaman i], a[href*="page="], a[href*="/page/"]') || pagTextRe.test((e.innerText || '').trim()))
      .slice(0, 15).map((e) => ({ path: cssPath(e), tag: e.tagName.toLowerCase(), text: (e.innerText || '').trim().slice(0, 30), html: snippet(e, 300) }));

    // schema.org Product data (public structured data): field coverage + the first product in full.
    const products = [];
    const visit = (n) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(visit); return; }
      if ([].concat(n['@type'] || []).includes('Product')) products.push(n);
      if (n['@graph']) visit(n['@graph']);
      if (n.itemListElement) visit([].concat(n.itemListElement).map((e) => (e && e.item) || e));
    };
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0, 10).map((sc) => {
      try { const j = JSON.parse(sc.textContent); visit(j); const arr = Array.isArray(j) ? j : [j]; return { types: [...new Set(arr.map((v) => v['@type']))] }; } catch { return { types: ['unparseable'] }; }
    });
    const freq = {};
    products.forEach((pr) => Object.keys(pr).forEach((k) => { freq[k] = (freq[k] || 0) + 1; }));
    const offerKeys = {};
    products.forEach((pr) => [].concat(pr.offers || []).slice(0, 1).forEach((o) => o && typeof o === 'object' && Object.keys(o).forEach((k) => { offerKeys[k] = (offerKeys[k] || 0) + 1; })));
    const jsonLdProducts = { count: products.length, fieldCoverage: freq, offerFieldCoverage: offerKeys, first: products[0] ? JSON.stringify(products[0]).slice(0, 4000) : null };

    // Hints for a product DETAIL page: price-looking text, label/value rows (weight, SKU, stock...), tables.
    const labelRe = /(berat|weight|dimensi|ukuran|garansi|merek|brand|sku|kode|stok|stock|tersedia|habis|kategori|model)/i;
    const short = (e) => (e.innerText || '').replace(/\s+/g, ' ').trim();
    const detailHints = {
      h1: short(document.querySelector('h1') || document.body).slice(0, 160),
      priceTexts: [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && priceRe.test(short(e)) && short(e).length < 40).slice(0, 8).map((e) => ({ path: cssPath(e), text: short(e) })),
      labelRows: [...document.querySelectorAll('body *')].filter((e) => e.children.length <= 3 && labelRe.test(short(e)) && short(e).length > 3 && short(e).length < 90).slice(0, 25).map((e) => ({ path: cssPath(e), text: short(e) })),
      tables: [...document.querySelectorAll('table, dl')].slice(0, 3).map((t) => ({ path: cssPath(t), html: snippet(t, 1500) })),
    };

    const x = new URL(location.href);
    return {
      page: { title: document.title.slice(0, 120), origin: x.origin, path: x.pathname, queryKeys: [...x.searchParams.keys()], pageParamValue: x.searchParams.get('page') },
      challengeFramesPresent: !!document.querySelector('iframe[src*="captcha" i], iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i], iframe[src*="turnstile" i]'),
      productCardCandidates: groups.slice(0, 5),
      paginationCandidates: pagination,
      structuredData: ld,
      jsonLdProducts,
      detailHints,
    };
  });
  return { generatedAt: new Date().toISOString(), note: 'Selector hints are unverified suggestions from the page structure. Verify each one in the browser before using it.', ...report };
}
