import { openDatabase, migrate } from '../src/db/index.js';
import { createProductRepo } from '../src/db/productRepo.js';
import { createImportRepo } from '../src/db/importRepo.js';
import { buildConfig } from '../src/config.js';

export async function makeDb() {
  const db = await openDatabase(':memory:');
  migrate(db);
  return { db, productRepo: createProductRepo(db), importRepo: createImportRepo(db) };
}
export const testConfig = (extra = {}) => buildConfig({ DATABASE_PATH: ':memory:', SUPPLIER_BASE_URL: 'https://supplier.example', NODE_ENV: 'test', ...extra });
export const sampleProduct = (n, extra = {}) => ({
  supplierSku: `SKU-${n}`, name: `Product ${n}`, brand: n % 2 ? 'Logitech' : 'Kingston', category: n % 3 ? 'Mouse' : 'Storage',
  supplierPrice: 50000 + n * 1000, supplierStock: n % 5, description: null, images: [], specifications: {}, weight: null, dimensions: null,
  supplierUrl: `https://supplier.example/p/${n}`, ...extra,
});
