// Resets the local database to fresh sample data: `npm run seed`.
// Safe to run while the dev server is up (SQLite handles the second connection).
import { defaultDbPath, migrate, openDb } from '../src/lib/db';
import { seedSample } from '../src/lib/seed';

const db = openDb();
migrate(db);
db.transaction(() => {
  for (const table of ['votes', 'spot_finds', 'spot_edits', 'spots', 'reports', 'price_points', 'listings', 'vouchers', 'products']) {
    db.prepare(`DELETE FROM ${table}`).run();
  }
  seedSample(db, new Date());
})();
const { n } = db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number };
console.log(`Seeded ${n} sample products into ${defaultDbPath()}`);
db.close();
