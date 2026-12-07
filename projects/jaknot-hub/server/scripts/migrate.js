import { buildConfig } from '../src/config.js';
import { openDatabase, migrate } from '../src/db/index.js';

const config = buildConfig();
const db = await openDatabase(config.databasePath);
const applied = migrate(db);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database already up to date.', `(${config.databasePath})`);
db.close();
