import { randomUUID } from 'node:crypto';
import type { DB } from './db';
import { sellerIdOf } from './seed';
import type {
  Listing, PlatformId, PricePoint, PriceReport, Product, Spot, SpotFind, SpotSchedule, StackSlot, Voucher, VoucherKind,
} from './types';

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come straight from SQLite */
const toProduct = (r: any): Product => ({
  id: r.id, name: r.name, brand: r.brand, category: r.category, imageEmoji: r.image_emoji, keywords: r.keywords,
});

const toListing = (r: any): Listing => ({
  id: r.id, productId: r.product_id, platform: r.platform, sellerId: r.seller_id, sellerName: r.seller_name,
  isMall: !!r.is_mall, priceCents: r.price_cents, shippingCents: r.shipping_cents, url: r.url, source: r.source,
  updatedAt: r.updated_at,
});

const opt = <T>(v: T | null): T | undefined => (v === null ? undefined : v);

const toVoucher = (r: any): Voucher => ({
  id: r.id, platform: r.platform, title: r.title, slot: r.slot, kind: r.kind,
  amountCents: opt(r.amount_cents), percentBps: opt(r.percent_bps), capCents: opt(r.cap_cents),
  minSpendCents: r.min_spend_cents, sellerId: opt(r.seller_id), mallOnly: !!r.mall_only,
  newUserOnly: !!r.new_user_only, cardId: opt(r.card_id), startsAt: opt(r.starts_at), endsAt: opt(r.ends_at),
  resetsDaily: !!r.resets_daily, claimUrl: r.claim_url, claimSteps: r.claim_steps, needsClaim: !!r.needs_claim,
  source: r.source, worksVotes: r.works_votes, expiredVotes: r.expired_votes, createdAt: r.created_at,
});

const toReport = (r: any): PriceReport => ({
  id: r.id, productId: r.product_id, platform: r.platform, listingId: opt(r.listing_id), paidCents: r.paid_cents,
  listedCents: opt(r.listed_cents), howNote: r.how_note, nickname: r.nickname, source: r.source,
  helpfulVotes: r.helpful_votes, createdAt: r.created_at, proofId: opt(r.proof_id ?? null),
});
const toSpot = (r: any): Spot => ({
  id: r.id, platform: r.platform, name: r.name, path: r.path, url: opt(r.url), what: r.what, schedule: r.schedule,
  startHour: opt(r.start_hour), endHour: opt(r.end_hour), days: opt(r.days), source: r.source, okVotes: r.ok_votes,
  editedAt: opt(r.edited_at), createdAt: r.created_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface NewSpot {
  platform: PlatformId;
  name: string;
  path: string;
  what: string;
  schedule: SpotSchedule;
  startHour?: number;
  endHour?: number;
  days?: string;
  url?: string;
}

export interface NewReport {
  productId: string;
  platform: PlatformId;
  paidCents: number;
  listedCents?: number;
  howNote: string;
  nickname: string;
  /** Screenshot saved by saveProof(). */
  proofId?: string;
}

export interface NewListing {
  /** Attach to this product, or create a product called `productName`. */
  productId?: string;
  productName: string;
  platform: PlatformId;
  externalId: string;
  url: string;
  sellerName: string;
  isMall: boolean;
  priceCents: number;
  shippingCents: number;
}

export interface NewVoucher {
  platform: PlatformId;
  title: string;
  slot: StackSlot;
  kind: VoucherKind;
  amountCents?: number;
  percentBps?: number;
  capCents?: number;
  minSpendCents: number;
  mallOnly: boolean;
  newUserOnly: boolean;
  cardId?: string;
  endsAt?: string;
  resetsDaily: boolean;
  claimUrl: string;
  claimSteps: string;
  needsClaim: boolean;
}

export type RecentReport = PriceReport & { productName: string; imageEmoji: string };

function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'item';
}

export function createRepo(db: DB) {
  const repo = {
    searchProducts(query: string): Product[] {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
      const where = words.map(() => "(lower(name || ' ' || brand || ' ' || category || ' ' || keywords) LIKE ?)");
      const sql = `SELECT * FROM products ${words.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name LIMIT 50`;
      return db.prepare(sql).all(...words.map(w => `%${w.replace(/[%_]/g, '')}%`)).map(toProduct);
    },

    getProduct(id: string): Product | undefined {
      const r = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      return r ? toProduct(r) : undefined;
    },

    listingsFor(productId: string): Listing[] {
      return db.prepare('SELECT * FROM listings WHERE product_id = ? ORDER BY price_cents').all(productId).map(toListing);
    },

    externalIdOf(listingId: string): string | undefined {
      const r = db.prepare('SELECT external_id FROM listings WHERE id = ?').get(listingId) as { external_id: string } | undefined;
      return r?.external_id;
    },

    findByLink(platform: PlatformId, externalId: string): Product | undefined {
      const r = db.prepare(`SELECT p.* FROM listings l JOIN products p ON p.id = l.product_id
        WHERE l.platform = ? AND l.external_id = ?`).get(platform, externalId);
      return r ? toProduct(r) : undefined;
    },

    pricePointsFor(productId: string): PricePoint[] {
      return db.prepare(`SELECT pp.listing_id, pp.price_cents, pp.observed_at FROM price_points pp
        JOIN listings l ON l.id = pp.listing_id WHERE l.product_id = ? ORDER BY pp.observed_at`)
        .all(productId)
        .map((r: any) => ({ listingId: r.listing_id, priceCents: r.price_cents, observedAt: r.observed_at })); // eslint-disable-line @typescript-eslint/no-explicit-any
    },

    allVouchers(): Voucher[] {
      return db.prepare('SELECT * FROM vouchers ORDER BY platform, slot, created_at DESC').all().map(toVoucher);
    },

    getVoucher(id: string): Voucher | undefined {
      const r = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id);
      return r ? toVoucher(r) : undefined;
    },

    reportsFor(productId: string): PriceReport[] {
      return db.prepare('SELECT * FROM reports WHERE product_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50')
        .all(productId).map(toReport);
    },

    recentReports(limit = 10): RecentReport[] {
      return db.prepare(`SELECT r.*, p.name AS product_name, p.image_emoji FROM reports r
        JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC, r.rowid DESC LIMIT ?`)
        .all(limit)
        .map((r: any) => ({ ...toReport(r), productName: r.product_name, imageEmoji: r.image_emoji })); // eslint-disable-line @typescript-eslint/no-explicit-any
    },

    addReport(input: NewReport, now: Date): string {
      const id = randomUUID();
      const listing = db.prepare('SELECT id FROM listings WHERE product_id = ? AND platform = ? ORDER BY price_cents LIMIT 1')
        .get(input.productId, input.platform) as { id: string } | undefined;
      db.prepare(`INSERT INTO reports (id, product_id, platform, listing_id, paid_cents, listed_cents, how_note, nickname,
        source, helpful_votes, created_at, proof_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'community', 0, ?, ?)`)
        .run(id, input.productId, input.platform, listing?.id ?? null, input.paidCents, input.listedCents ?? null,
          input.howNote, input.nickname, now.toISOString(), input.proofId ?? null);
      return id;
    },

    /** Adds or updates a listing from a pasted link. Returns the product id. */
    addListing(input: NewListing, now: Date): string {
      const ts = now.toISOString();
      return db.transaction(() => {
        const existing = db.prepare('SELECT id, product_id FROM listings WHERE platform = ? AND external_id = ?')
          .get(input.platform, input.externalId) as { id: string; product_id: string } | undefined;
        if (existing) {
          db.prepare('UPDATE listings SET price_cents = ?, shipping_cents = ?, updated_at = ? WHERE id = ?')
            .run(input.priceCents, input.shippingCents, ts, existing.id);
          db.prepare('INSERT INTO price_points (listing_id, price_cents, observed_at) VALUES (?, ?, ?)')
            .run(existing.id, input.priceCents, ts);
          return existing.product_id;
        }
        let productId = input.productId && repo.getProduct(input.productId) ? input.productId : undefined;
        if (!productId) {
          productId = `${slugify(input.productName)}-${randomUUID().slice(0, 6)}`;
          db.prepare(`INSERT INTO products (id, name, brand, category, image_emoji, keywords, created_at)
            VALUES (?, ?, '', '', '🛍️', '', ?)`).run(productId, input.productName, ts);
        }
        const listingId = randomUUID();
        db.prepare(`INSERT INTO listings (id, product_id, platform, external_id, seller_id, seller_name, is_mall,
          price_cents, shipping_cents, url, source, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'community', ?)`)
          .run(listingId, productId, input.platform, input.externalId, sellerIdOf(input.platform, input.sellerName),
            input.sellerName, input.isMall ? 1 : 0, input.priceCents, input.shippingCents, input.url, ts);
        db.prepare('INSERT INTO price_points (listing_id, price_cents, observed_at) VALUES (?, ?, ?)')
          .run(listingId, input.priceCents, ts);
        return productId;
      })();
    },

    addVoucher(input: NewVoucher, now: Date): string {
      const id = randomUUID();
      db.prepare(`INSERT INTO vouchers (id, platform, title, slot, kind, amount_cents, percent_bps, cap_cents,
        min_spend_cents, seller_id, mall_only, new_user_only, card_id, starts_at, ends_at, resets_daily, claim_url,
        claim_steps, needs_claim, source, works_votes, expired_votes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'community', 0, 0, ?)`)
        .run(id, input.platform, input.title, input.slot, input.kind, input.amountCents ?? null,
          input.percentBps ?? null, input.capCents ?? null, input.minSpendCents, input.mallOnly ? 1 : 0,
          input.newUserOnly ? 1 : 0, input.cardId ?? null, now.toISOString(), input.endsAt ?? null,
          input.resetsDaily ? 1 : 0, input.claimUrl, input.claimSteps, input.needsClaim ? 1 : 0, now.toISOString());
      return id;
    },

    /** One vote per voter per voucher. Voting again with a different value moves the vote. */
    voteVoucher(voucherId: string, voterId: string, value: 'works' | 'expired', now: Date): void {
      db.transaction(() => {
        const prev = db.prepare(`SELECT value FROM votes WHERE target_type = 'voucher' AND target_id = ? AND voter_id = ?`)
          .get(voucherId, voterId) as { value: string } | undefined;
        if (prev?.value === value) return;
        const col = (v: string) => (v === 'works' ? 'works_votes' : 'expired_votes');
        if (prev) db.prepare(`UPDATE vouchers SET ${col(prev.value)} = MAX(0, ${col(prev.value)} - 1) WHERE id = ?`).run(voucherId);
        db.prepare(`UPDATE vouchers SET ${col(value)} = ${col(value)} + 1 WHERE id = ?`).run(voucherId);
        db.prepare(`INSERT INTO votes (target_type, target_id, voter_id, value, created_at) VALUES ('voucher', ?, ?, ?, ?)
          ON CONFLICT (target_type, target_id, voter_id) DO UPDATE SET value = excluded.value, created_at = excluded.created_at`)
          .run(voucherId, voterId, value, now.toISOString());
      })();
    },

    allSpots(): Spot[] {
      return db.prepare('SELECT * FROM spots ORDER BY platform, created_at, rowid').all().map(toSpot);
    },

    getSpot(id: string): Spot | undefined {
      const r = db.prepare('SELECT * FROM spots WHERE id = ?').get(id);
      return r ? toSpot(r) : undefined;
    },

    addSpot(input: NewSpot, now: Date): string {
      const id = `${input.platform}-${slugify(input.name)}-${randomUUID().slice(0, 6)}`;
      db.prepare(`INSERT INTO spots (id, platform, name, path, url, what, schedule, start_hour, end_hour, days, source,
        ok_votes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'community', 0, ?)`)
        .run(id, input.platform, input.name, input.path, input.url ?? null, input.what, input.schedule,
          input.startHour ?? null, input.endHour ?? null, input.days ?? null, now.toISOString());
      return id;
    },

    /** Wiki-style fix of a tap path. The old path is kept; confirmations reset because they were for it. */
    editSpotPath(spotId: string, path: string, voterId: string, now: Date): void {
      db.transaction(() => {
        const cur = repo.getSpot(spotId);
        if (!cur || cur.path === path) return;
        db.prepare('INSERT INTO spot_edits (spot_id, old_path, new_path, voter_id, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(spotId, cur.path, path, voterId, now.toISOString());
        db.prepare('UPDATE spots SET path = ?, edited_at = ?, ok_votes = 0 WHERE id = ?').run(path, now.toISOString(), spotId);
        db.prepare(`DELETE FROM votes WHERE target_type = 'spot' AND target_id = ?`).run(spotId);
      })();
    },

    spotHistory(spotId: string): { oldPath: string; newPath: string; createdAt: string }[] {
      return (db.prepare('SELECT old_path, new_path, created_at FROM spot_edits WHERE spot_id = ? ORDER BY id DESC LIMIT 20')
        .all(spotId) as { old_path: string; new_path: string; created_at: string }[])
        .map(r => ({ oldPath: r.old_path, newPath: r.new_path, createdAt: r.created_at }));
    },

    /** "This path is correct", once per voter. */
    confirmSpot(spotId: string, voterId: string, now: Date): void {
      db.transaction(() => {
        const r = db.prepare(`INSERT OR IGNORE INTO votes (target_type, target_id, voter_id, value, created_at)
          VALUES ('spot', ?, ?, 'ok', ?)`).run(spotId, voterId, now.toISOString());
        if (r.changes) db.prepare('UPDATE spots SET ok_votes = ok_votes + 1 WHERE id = ?').run(spotId);
      })();
    },

    addFind(spotId: string, note: string, now: Date): string {
      const id = randomUUID();
      db.prepare('INSERT INTO spot_finds (id, spot_id, note, created_at) VALUES (?, ?, ?, ?)').run(id, spotId, note, now.toISOString());
      return id;
    },

    findsSince(since: Date): SpotFind[] {
      return (db.prepare('SELECT * FROM spot_finds WHERE created_at >= ? ORDER BY created_at DESC, rowid DESC LIMIT 500')
        .all(since.toISOString()) as { id: string; spot_id: string; note: string; created_at: string }[])
        .map(r => ({ id: r.id, spotId: r.spot_id, note: r.note, createdAt: r.created_at }));
    },

    /** Marks a price report helpful, once per voter. */
    voteReportHelpful(reportId: string, voterId: string, now: Date): void {
      db.transaction(() => {
        const r = db.prepare(`INSERT OR IGNORE INTO votes (target_type, target_id, voter_id, value, created_at)
          VALUES ('report', ?, ?, 'helpful', ?)`).run(reportId, voterId, now.toISOString());
        if (r.changes) db.prepare('UPDATE reports SET helpful_votes = helpful_votes + 1 WHERE id = ?').run(reportId);
      })();
    },
  };
  return repo;
}

export type Repo = ReturnType<typeof createRepo>;
