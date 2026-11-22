import { beforeEach, describe, expect, test } from 'vitest';
import Database from 'better-sqlite3';
import { createRepo, type Repo } from './repo';
import { migrate } from './db';
import { seedSample } from './seed';
import { NOW } from '@/test/factories';
import { isActive } from './pricing';

let repo: Repo;

beforeEach(() => {
  const db = new Database(':memory:');
  migrate(db);
  seedSample(db, NOW);
  repo = createRepo(db);
});

describe('sample data', () => {
  test('every sample product has listings on at least two platforms', () => {
    for (const p of repo.searchProducts('')) {
      const platforms = new Set(repo.listingsFor(p.id).map(l => l.platform));
      expect(platforms.size, p.name).toBeGreaterThanOrEqual(2);
    }
  });

  test('sample vouchers are active when seeded', () => {
    const vouchers = repo.allVouchers();
    expect(vouchers.length).toBeGreaterThan(10);
    expect(vouchers.every(v => isActive(v, NOW))).toBe(true);
  });
});

describe('searchProducts', () => {
  test('matches every word, in any field, ignoring case', () => {
    const names = repo.searchProducts('AIRPODS pro').map(p => p.name);
    expect(names).toContain('Apple AirPods Pro 2 (USB-C)');
    expect(repo.searchProducts('airpods dyson')).toEqual([]);
  });
});

describe('findByLink', () => {
  test('finds the product a known listing link belongs to', () => {
    const l = repo.listingsFor(repo.searchProducts('airpods')[0].id)[0];
    const ext = repo.externalIdOf(l.id)!;
    expect(repo.findByLink(l.platform, ext)?.id).toBe(l.productId);
  });

  test('returns undefined for unknown links', () => {
    expect(repo.findByLink('shopee', '1.2')).toBeUndefined();
  });
});

describe('community writes', () => {
  test('a new price report shows first in that product\'s reports', () => {
    const p = repo.searchProducts('airpods')[0];
    repo.addReport({ productId: p.id, platform: 'lazada', paidCents: 25000, howNote: '11.11 voucher', nickname: 'kiasu' }, NOW);
    const [first] = repo.reportsFor(p.id);
    expect(first.paidCents).toBe(25000);
    expect(first.source).toBe('community');
  });

  test('a report keeps its screenshot proof id', () => {
    const p = repo.searchProducts('airpods')[0];
    repo.addReport({ productId: p.id, platform: 'shopee', paidCents: 25500, howNote: 'proof', nickname: '', proofId: 'abc.jpg' }, NOW);
    expect(repo.reportsFor(p.id)[0].proofId).toBe('abc.jpg');
    expect(repo.recentReports(1)[0].proofId).toBe('abc.jpg');
  });

  test('adding a listing with a new product name creates the product', () => {
    const productId = repo.addListing({
      productName: 'Test Kettle 1.7L', platform: 'shopee', externalId: '9.9',
      url: 'https://shopee.sg/kettle-i.9.9', sellerName: 'Kettle Shop', isMall: false,
      priceCents: 3990, shippingCents: 199,
    }, NOW);
    expect(repo.getProduct(productId)?.name).toBe('Test Kettle 1.7L');
    expect(repo.findByLink('shopee', '9.9')?.id).toBe(productId);
    expect(repo.pricePointsFor(productId)).toHaveLength(1);
  });

  test('re-adding a known link updates its price instead of duplicating it', () => {
    const input = {
      productName: 'Test Kettle 1.7L', platform: 'shopee' as const, externalId: '9.9',
      url: 'https://shopee.sg/kettle-i.9.9', sellerName: 'Kettle Shop', isMall: false,
      priceCents: 3990, shippingCents: 199,
    };
    const id = repo.addListing(input, NOW);
    repo.addListing({ ...input, priceCents: 3590 }, NOW);
    const listings = repo.listingsFor(id);
    expect(listings).toHaveLength(1);
    expect(listings[0].priceCents).toBe(3590);
    expect(repo.pricePointsFor(id)).toHaveLength(2);
  });
});

describe('migrate', () => {
  test('adds the proof column to a database made before proofs existed', () => {
    const old = new Database(':memory:');
    old.exec(`CREATE TABLE reports (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, platform TEXT NOT NULL,
      listing_id TEXT, paid_cents INTEGER NOT NULL, listed_cents INTEGER, how_note TEXT NOT NULL DEFAULT '',
      nickname TEXT NOT NULL DEFAULT '', source TEXT NOT NULL, helpful_votes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL)`);
    migrate(old);
    migrate(old); // running twice is safe
    const cols = (old.prepare('PRAGMA table_info(reports)').all() as { name: string }[]).map(c => c.name);
    expect(cols).toContain('proof_id');
  });
});

describe('voting', () => {
  test('one vote per person per voucher; changing your mind moves the vote', () => {
    const v = repo.allVouchers()[0];
    const before = { works: v.worksVotes, expired: v.expiredVotes };
    repo.voteVoucher(v.id, 'alice', 'works', NOW);
    repo.voteVoucher(v.id, 'alice', 'works', NOW);
    let after = repo.getVoucher(v.id)!;
    expect(after.worksVotes).toBe(before.works + 1);
    repo.voteVoucher(v.id, 'alice', 'expired', NOW);
    after = repo.getVoucher(v.id)!;
    expect(after.worksVotes).toBe(before.works);
    expect(after.expiredVotes).toBe(before.expired + 1);
  });
});

describe('voucher places (spots)', () => {
  test('sample places exist for every platform', () => {
    const platforms = new Set(repo.allSpots().map(s => s.platform));
    expect([...platforms].sort()).toEqual(['amazon', 'lazada', 'qoo10', 'shopee', 'taobao']);
  });

  test('anyone can fix a tap path, and the old one is kept in history', () => {
    const s = repo.allSpots()[0];
    repo.editSpotPath(s.id, 'Me → Vouchers → New menu', 'bob', NOW);
    const after = repo.getSpot(s.id)!;
    expect(after.path).toBe('Me → Vouchers → New menu');
    expect(after.editedAt).toBe(NOW.toISOString());
    expect(after.okVotes).toBe(0); // confirmations were for the old path
    expect(repo.spotHistory(s.id)[0]).toMatchObject({ oldPath: s.path, newPath: 'Me → Vouchers → New menu' });
  });

  test('"path is correct" counts once per person', () => {
    const s = repo.allSpots()[0];
    repo.confirmSpot(s.id, 'alice', NOW);
    repo.confirmSpot(s.id, 'alice', NOW);
    expect(repo.getSpot(s.id)!.okVotes).toBe(s.okVotes + 1);
  });

  test('finds posted today are listed per place, newest first', () => {
    const s = repo.allSpots()[0];
    repo.addFind(s.id, 'S$5 off min S$40', new Date(NOW.getTime() - 60_000));
    repo.addFind(s.id, 'Free shipping', NOW);
    const since = new Date(NOW.getTime() - 3600_000);
    expect(repo.findsSince(since).filter(f => f.spotId === s.id).map(f => f.note)).toEqual(['Free shipping', 'S$5 off min S$40']);
  });

  test('a new place can be added', () => {
    const id = repo.addSpot({ platform: 'lazada', name: 'LazGame', path: 'Account → LazGame', what: 'Coins', schedule: 'daily' }, NOW);
    expect(repo.getSpot(id)).toMatchObject({ name: 'LazGame', source: 'community' });
  });
});
