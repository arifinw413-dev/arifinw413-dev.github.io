/** Builds Shopee listing copy from supplier product data (pure, no React). */

const hashtag = (s) => `#${String(s).replace(/[^A-Za-z0-9]+/g, '')}`;

export function buildListingCopy(product) {
  const features = product.features || [];
  const bullets = features.map((f) => `• ${f}`).join('\n');
  const months = product.warranty?.match(/\d+/)?.[0];
  const body = bullets ? `Fitur Unggulan:\n${bullets}` : product.description ? `Deskripsi:\n${product.description}` : '';

  const shopee = [
    `⭐ 100% ORIGINAL ${product.brand.toUpperCase()} JAKARTA RESMI${months ? ` - GARANSI ${months} BULAN` : ''}`,
    '',
    `${product.name}. Barang ready stock, dikirim dari Jakarta.`,
    '',
    body,
    '',
    'Isi Paket:',
    `1x ${product.name}`,
    `1x ${product.packaging || 'Retail box, bubble wrap'}`,
    ...(product.warranty ? [`1x Kartu Garansi (${product.warranty})`] : []),
  ].join('\n');

  const original = [
    ...Object.entries(product.specs || {}).map(([k, v]) => `${k}: ${v}`),
    ...(!Object.keys(product.specs || {}).length && product.description ? [product.description] : []),
  ].join('\n');

  const tags = [...new Set([product.brand, product.category?.split(' ')[0], product.kind !== 'box' ? product.kind : null, 'JaknotHub'])]
    .filter(Boolean)
    .map(hashtag);

  return { shopee, original, tags, keywords: product.keywords || [] };
}
