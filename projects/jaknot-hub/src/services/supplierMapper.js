/** Maps backend products to the shape the catalog UI already uses. Pure, unit-tested. */
const KINDS = [
  ['mouse', /\bmouse\b/i], ['keyboard', /keyboard|keypad/i], ['hub', /\bhub\b|docking|adapter usb|usb[- ]?c/i], ['router', /router|access point|wi-?fi|repeater/i],
  ['cable', /cable|kabel|converter/i], ['ssd', /\bssd\b|harddisk|\bhdd\b|flash ?disk|memory card|micro ?sd/i], ['webcam', /webcam|camera/i],
  ['headset', /headset|headphone|earphone|earbuds|speaker/i], ['cooling', /cooling|cooler|fan/i],
];
export const guessKind = (name = '') => KINDS.find(([, re]) => re.test(name))?.[0] || 'box';

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

export function mapApiProduct(p) {
  return {
    live: true,
    id: p.id,
    sku: p.supplierSku,
    name: p.name,
    brand: p.brand || 'Unknown brand',
    category: p.category || 'Uncategorized',
    kind: guessKind(p.name),
    supplierPrice: p.supplierPrice,
    stock: p.supplierStock, // null = quantity unknown
    availability: p.availability,
    shopeeStatus: 'not_listed',
    additionalCosts: 0,
    isNewToday: p.createdAt ? new Date(p.createdAt).getTime() >= startOfToday() : false,
    tagline: '',
    weightGrams: p.weight ?? null,
    dimensions: p.dimensions || 'Not provided',
    warranty: null,
    description: p.description || '',
    features: [],
    specs: p.specifications || {},
    images: p.images || [], // photos in use: supplier gallery minus the ones the owner hid, chosen main first
    allImages: p.allImages || p.images || [],
    imagePrefs: p.imagePrefs || { hidden: [], main: null },
    supplierUrl: p.supplierUrl || null,
    endpoint: p.supplierUrl || null,
    lastSyncedAt: p.lastSyncedAt,
    tiktok: p.tiktok || null, // export status from the backend: not_exported | exported | live
    shopee: p.shopee || null,
  };
}
