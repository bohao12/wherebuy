import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { seedSample } from './seed';
import { seedSpots } from './seedSpots';

export type DB = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  image_emoji TEXT NOT NULL DEFAULT '🛍️',
  keywords TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  platform TEXT NOT NULL,
  external_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  is_mall INTEGER NOT NULL DEFAULT 0,
  price_cents INTEGER NOT NULL,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (platform, external_id)
);
CREATE INDEX IF NOT EXISTS listings_product ON listings(product_id);

CREATE TABLE IF NOT EXISTS price_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  price_cents INTEGER NOT NULL,
  observed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS price_points_listing ON price_points(listing_id, observed_at);

CREATE TABLE IF NOT EXISTS vouchers (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  slot TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount_cents INTEGER,
  percent_bps INTEGER,
  cap_cents INTEGER,
  min_spend_cents INTEGER NOT NULL DEFAULT 0,
  seller_id TEXT,
  mall_only INTEGER NOT NULL DEFAULT 0,
  new_user_only INTEGER NOT NULL DEFAULT 0,
  card_id TEXT,
  starts_at TEXT,
  ends_at TEXT,
  resets_daily INTEGER NOT NULL DEFAULT 0,
  claim_url TEXT NOT NULL,
  claim_steps TEXT NOT NULL,
  needs_claim INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL,
  works_votes INTEGER NOT NULL DEFAULT 0,
  expired_votes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  platform TEXT NOT NULL,
  listing_id TEXT,
  paid_cents INTEGER NOT NULL,
  listed_cents INTEGER,
  how_note TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL,
  helpful_votes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  proof_id TEXT
);
CREATE INDEX IF NOT EXISTS reports_product ON reports(product_id, created_at);

CREATE TABLE IF NOT EXISTS spots (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  url TEXT,
  what TEXT NOT NULL DEFAULT '',
  schedule TEXT NOT NULL,
  start_hour INTEGER,
  end_hour INTEGER,
  days TEXT,
  source TEXT NOT NULL,
  ok_votes INTEGER NOT NULL DEFAULT 0,
  edited_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS spot_edits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  spot_id TEXT NOT NULL REFERENCES spots(id),
  old_path TEXT NOT NULL,
  new_path TEXT NOT NULL,
  voter_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS spot_finds (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL REFERENCES spots(id),
  note TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS spot_finds_time ON spot_finds(created_at);

CREATE TABLE IF NOT EXISTS votes (
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  voter_id TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (target_type, target_id, voter_id)
);
`;

/** Columns added after the first release, applied to older databases. */
const ADDED_COLUMNS: [table: string, column: string, type: string][] = [
  ['reports', 'proof_id', 'TEXT'],
];

export function migrate(db: DB): void {
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  for (const [table, column, type] of ADDED_COLUMNS) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

export function defaultDbPath(): string {
  return process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'wherebuy.db');
}

/** Opens (and if new, creates and fills with sample data) the database file. */
export function openDb(file = defaultDbPath()): DB {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  migrate(db);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number };
  if (n === 0) seedSample(db, new Date());
  const spots = db.prepare('SELECT COUNT(*) AS n FROM spots').get() as { n: number };
  if (spots.n === 0) seedSpots(db, new Date()); // databases created before voucher places existed
  return db;
}

const g = globalThis as unknown as { __wherebuyDb?: DB };

/** One shared connection per server process (survives dev hot reloads). */
export function getDb(): DB {
  g.__wherebuyDb ??= openDb();
  return g.__wherebuyDb;
}
