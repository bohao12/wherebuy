// Sample data so the app is usable on day one. Every row is marked source = 'sample' and the
// UI labels it "Sample". Prices, sellers and promos are illustrative, not live quotes.
import type { DB } from './db';
import { PLATFORMS } from './platforms';
import { seedSpots } from './seedSpots';
import type { PlatformId, StackSlot, VoucherKind } from './types';

interface SampleListing {
  platform: PlatformId;
  seller: string;
  mall?: boolean;
  price: number;
  ship?: number;
}

interface SampleProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  emoji: string;
  keywords: string;
  listings: SampleListing[];
}

const PRODUCTS: SampleProduct[] = [
  {
    id: 'airpods-pro-2', name: 'Apple AirPods Pro 2 (USB-C)', brand: 'Apple', category: 'Audio', emoji: '🎧',
    keywords: 'earbuds earphones wireless anc noise cancelling',
    listings: [
      { platform: 'shopee', seller: 'GadgetHub SG', mall: true, price: 299 },
      { platform: 'lazada', seller: 'TechWorld Official', mall: true, price: 305 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 289 },
      { platform: 'qoo10', seller: 'ParallelPro', price: 279, ship: 3.5 },
    ],
  },
  {
    id: 'sony-wh1000xm5', name: 'Sony WH-1000XM5 Headphones', brand: 'Sony', category: 'Audio', emoji: '🎧',
    keywords: 'headphones over-ear anc noise cancelling wireless',
    listings: [
      { platform: 'shopee', seller: 'Sony Store Partner', mall: true, price: 429 },
      { platform: 'lazada', seller: 'AudioHouse', mall: true, price: 439 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 399 },
      { platform: 'qoo10', seller: 'SoundDeals', price: 389, ship: 4 },
    ],
  },
  {
    id: 'dyson-v12', name: 'Dyson V12 Detect Slim', brand: 'Dyson', category: 'Home', emoji: '🧹',
    keywords: 'vacuum cordless stick cleaner',
    listings: [
      { platform: 'shopee', seller: 'HomePro Mall', mall: true, price: 899 },
      { platform: 'lazada', seller: 'Dyson Partner Store', mall: true, price: 879 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 949 },
    ],
  },
  {
    id: 'switch-2', name: 'Nintendo Switch 2 Console', brand: 'Nintendo', category: 'Gaming', emoji: '🎮',
    keywords: 'console game gaming handheld',
    listings: [
      { platform: 'shopee', seller: 'GameXpress', mall: true, price: 699 },
      { platform: 'lazada', seller: 'PlayZone', mall: true, price: 689 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 709 },
      { platform: 'qoo10', seller: 'GameImport', price: 669, ship: 5 },
    ],
  },
  {
    id: 'laneige-lip-mask', name: 'Laneige Lip Sleeping Mask 20g', brand: 'Laneige', category: 'Beauty', emoji: '💋',
    keywords: 'lip balm skincare berry',
    listings: [
      { platform: 'shopee', seller: 'BeautyBay SG', mall: true, price: 22.9, ship: 1.99 },
      { platform: 'lazada', seller: 'GlowMall', mall: true, price: 24.5 },
      { platform: 'qoo10', seller: 'K-Beauty Direct', price: 18.9, ship: 2.5 },
      { platform: 'taobao', seller: '韩妆小铺', price: 15.8, ship: 6 },
    ],
  },
  {
    id: 'xiaomi-robot-vacuum', name: 'Xiaomi Robot Vacuum S20', brand: 'Xiaomi', category: 'Home', emoji: '🤖',
    keywords: 'robot vacuum mop cleaner',
    listings: [
      { platform: 'shopee', seller: 'Xiaomi Partner Store', mall: true, price: 329 },
      { platform: 'lazada', seller: 'SmartHome SG', mall: true, price: 319 },
      { platform: 'taobao', seller: '小米生态店', price: 260, ship: 25 },
    ],
  },
  {
    id: 'kindle-paperwhite', name: 'Kindle Paperwhite 16GB', brand: 'Amazon', category: 'Electronics', emoji: '📖',
    keywords: 'ereader e-reader kindle books',
    listings: [
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 239 },
      { platform: 'shopee', seller: 'ReadMore', price: 255 },
      { platform: 'lazada', seller: 'eBook Hub', price: 249, ship: 2.99 },
    ],
  },
  {
    id: 'mx-master-3s', name: 'Logitech MX Master 3S Mouse', brand: 'Logitech', category: 'Electronics', emoji: '🖱️',
    keywords: 'mouse wireless ergonomic office',
    listings: [
      { platform: 'shopee', seller: 'Logi Partner', mall: true, price: 139 },
      { platform: 'lazada', seller: 'PC Mart', price: 135 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 129 },
      { platform: 'taobao', seller: '罗技数码', price: 98, ship: 12 },
    ],
  },
  {
    id: 'anker-737', name: 'Anker 737 Power Bank 24,000mAh', brand: 'Anker', category: 'Electronics', emoji: '🔋',
    keywords: 'powerbank charger battery portable',
    listings: [
      { platform: 'shopee', seller: 'Anker Partner', mall: true, price: 119 },
      { platform: 'lazada', seller: 'ChargeIt', mall: true, price: 109 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 115 },
    ],
  },
  {
    id: 'pampers-xl', name: 'Pampers Premium Care Pants XL (2 × 36)', brand: 'Pampers', category: 'Baby', emoji: '🍼',
    keywords: 'diapers nappies baby pants',
    listings: [
      { platform: 'shopee', seller: 'BabyMart', mall: true, price: 52 },
      { platform: 'lazada', seller: 'MumsChoice', mall: true, price: 49.9 },
      { platform: 'amazon', seller: 'Amazon.sg', mall: true, price: 54 },
    ],
  },
];

interface SampleVoucher {
  id: string;
  platform: PlatformId;
  title: string;
  slot: StackSlot;
  kind: VoucherKind;
  amount?: number;
  percent?: number;
  cap?: number;
  min: number;
  seller?: string;
  mallOnly?: boolean;
  newUserOnly?: boolean;
  card?: string;
  daily?: boolean;
  needsClaim?: boolean;
  /** Days until it ends, from seeding time. */
  days: number;
  steps?: string;
}

const VOUCHERS: SampleVoucher[] = [
  // Shopee
  { id: 's-daily-3', platform: 'shopee', title: 'Daily S$3 off', slot: 'platform', kind: 'fixed', amount: 3, min: 30, daily: true, days: 30 },
  { id: 's-12pct', platform: 'shopee', title: '12% off, capped S$15', slot: 'platform', kind: 'percent', percent: 12, cap: 15, min: 60, days: 5 },
  { id: 's-mall-20', platform: 'shopee', title: 'Mall S$20 off', slot: 'platform', kind: 'fixed', amount: 20, min: 300, mallOnly: true, days: 7 },
  { id: 's-new-10', platform: 'shopee', title: 'New user S$10 off', slot: 'platform', kind: 'fixed', amount: 10, min: 20, newUserOnly: true, days: 60 },
  { id: 's-ship', platform: 'shopee', title: 'Free shipping (up to S$3)', slot: 'shipping', kind: 'fixed', amount: 3, min: 12, days: 14 },
  { id: 's-gadgethub-8', platform: 'shopee', title: 'GadgetHub SG: S$8 off', slot: 'shop', kind: 'fixed', amount: 8, min: 200, seller: 'shopee-gadgethub-sg', days: 10, steps: 'Open the GadgetHub SG shop page → tap Claim on the shop voucher' },
  { id: 's-spay-4', platform: 'shopee', title: 'ShopeePay S$4 off', slot: 'payment', kind: 'fixed', amount: 4, min: 40, card: 'shopeepay', needsClaim: false, days: 20, steps: 'Applies at checkout when paying with ShopeePay / SPayLater' },
  { id: 's-dbs-10', platform: 'shopee', title: 'DBS/POSB cards S$10 off', slot: 'payment', kind: 'fixed', amount: 10, min: 150, card: 'dbs', needsClaim: false, days: 10, steps: 'Enter the bank promo at checkout when paying by DBS/POSB card' },
  // Lazada
  { id: 'l-8', platform: 'lazada', title: 'S$8 off', slot: 'platform', kind: 'fixed', amount: 8, min: 80, days: 6 },
  { id: 'l-lazmall-15pct', platform: 'lazada', title: 'LazMall 15% off, capped S$20', slot: 'platform', kind: 'percent', percent: 15, cap: 20, min: 100, mallOnly: true, days: 4 },
  { id: 'l-daily-2', platform: 'lazada', title: 'Daily S$2 off', slot: 'platform', kind: 'fixed', amount: 2, min: 25, daily: true, days: 30 },
  { id: 'l-ship', platform: 'lazada', title: 'Free shipping (up to S$2.99)', slot: 'shipping', kind: 'fixed', amount: 2.99, min: 15, days: 14 },
  { id: 'l-new-12', platform: 'lazada', title: 'New user S$12 off', slot: 'platform', kind: 'fixed', amount: 12, min: 15, newUserOnly: true, days: 60 },
  { id: 'l-uob-15', platform: 'lazada', title: 'UOB cards S$15 off', slot: 'payment', kind: 'fixed', amount: 15, min: 200, card: 'uob', needsClaim: false, days: 10, steps: 'Applies at checkout when paying by UOB card' },
  { id: 'l-playzone-10', platform: 'lazada', title: 'PlayZone: S$10 off', slot: 'shop', kind: 'fixed', amount: 10, min: 500, seller: 'lazada-playzone', days: 8, steps: 'Open the PlayZone store page → Collect the store voucher' },
  // Amazon.sg
  { id: 'a-new-10', platform: 'amazon', title: 'First app order S$10 off', slot: 'platform', kind: 'fixed', amount: 10, min: 50, newUserOnly: true, days: 60 },
  { id: 'a-citi-8pct', platform: 'amazon', title: 'Citi cards 8% off, capped S$30', slot: 'payment', kind: 'percent', percent: 8, cap: 30, min: 100, card: 'citi', needsClaim: false, days: 12, steps: 'Applies at checkout when paying by Citi card' },
  { id: 'a-coupon-5', platform: 'amazon', title: 'Clip coupon S$5 off audio', slot: 'platform', kind: 'fixed', amount: 5, min: 100, days: 9 },
  // Taobao
  { id: 't-3', platform: 'taobao', title: 'S$3 off', slot: 'platform', kind: 'fixed', amount: 3, min: 29, days: 15 },
  { id: 't-ship-5', platform: 'taobao', title: 'Consolidated shipping S$5 off', slot: 'shipping', kind: 'fixed', amount: 5, min: 40, days: 15 },
  // Qoo10
  { id: 'q-10pct', platform: 'qoo10', title: '10% off, capped S$15', slot: 'platform', kind: 'percent', percent: 10, cap: 15, min: 50, days: 3 },
  { id: 'q-daily-1', platform: 'qoo10', title: 'Daily S$1 off', slot: 'platform', kind: 'fixed', amount: 1, min: 10, daily: true, days: 30 },
  // Cashback (claimed by starting the purchase from a cashback app)
  ...(['shopee', 'lazada', 'amazon', 'qoo10'] as PlatformId[]).map((p, i): SampleVoucher => ({
    id: `cb-${p}`, platform: p, title: `Cashback app ${[3, 4, 2, 5][i]}% (capped S$15)`, slot: 'cashback', kind: 'percent',
    percent: [3, 4, 2, 5][i], cap: 15, min: 0, needsClaim: false, days: 30,
    steps: `Open ${PLATFORMS[p].name} through a cashback app before buying, then pay as usual`,
  })),
];

interface SampleReport {
  product: string;
  platform: PlatformId;
  paid: number;
  listed: number;
  note: string;
  nick: string;
  daysAgo: number;
}

const REPORTS: SampleReport[] = [
  { product: 'airpods-pro-2', platform: 'shopee', paid: 262, listed: 299, note: '11.11: 12% platform voucher + DBS card S$10 + cashback app', nick: 'kiasu_kat', daysAgo: 11 },
  { product: 'airpods-pro-2', platform: 'amazon', paid: 271, listed: 289, note: 'Citi 8% off at checkout', nick: 'deal_hunter', daysAgo: 4 },
  { product: 'sony-wh1000xm5', platform: 'amazon', paid: 368, listed: 399, note: 'Citi 8% + clip coupon', nick: 'audiophile88', daysAgo: 2 },
  { product: 'dyson-v12', platform: 'lazada', paid: 829, listed: 879, note: 'LazMall 15% capped S$20 + UOB S$15 + cashback', nick: 'cleanfreak', daysAgo: 6 },
  { product: 'switch-2', platform: 'qoo10', paid: 637, listed: 669, note: 'MegaQoo 10% (capped S$15) + cashback app 5%', nick: 'gamer_sg', daysAgo: 8 },
  { product: 'laneige-lip-mask', platform: 'taobao', paid: 16.8, listed: 15.8, note: 'Shipping voucher made consolidated shipping cheap', nick: 'glowup', daysAgo: 3 },
  { product: 'mx-master-3s', platform: 'amazon', paid: 119, listed: 129, note: 'Price dropped during 11.11, no vouchers', nick: 'deskwarrior', daysAgo: 10 },
  { product: 'pampers-xl', platform: 'lazada', paid: 44.9, listed: 49.9, note: 'Daily S$2 + free shipping + cashback, bought 2 packs', nick: 'mum_of_two', daysAgo: 1 },
  { product: 'anker-737', platform: 'lazada', paid: 96, listed: 109, note: 'S$8 off + cashback app', nick: 'powerup', daysAgo: 5 },
];

const cents = (dollars: number) => Math.round(dollars * 100);
const DAY = 86_400_000;

/** Small deterministic PRNG so sample price histories look the same on every seed. */
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function sellerIdOf(platform: PlatformId, seller: string): string {
  const slug = seller.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${platform}-${slug || 'seller'}`;
}

/** Inserts the sample data. Dates are relative to `now`, so vouchers are live when seeded. */
export function seedSample(db: DB, now: Date): void {
  const iso = (d: Date) => d.toISOString();
  const at = (days: number) => iso(new Date(now.getTime() + days * DAY));

  const insertProduct = db.prepare(`INSERT INTO products (id, name, brand, category, image_emoji, keywords, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const insertListing = db.prepare(`INSERT INTO listings (id, product_id, platform, external_id, seller_id, seller_name,
    is_mall, price_cents, shipping_cents, url, source, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sample', ?)`);
  const insertPoint = db.prepare('INSERT INTO price_points (listing_id, price_cents, observed_at) VALUES (?, ?, ?)');
  const insertVoucher = db.prepare(`INSERT INTO vouchers (id, platform, title, slot, kind, amount_cents, percent_bps,
    cap_cents, min_spend_cents, seller_id, mall_only, new_user_only, card_id, starts_at, ends_at, resets_daily,
    claim_url, claim_steps, needs_claim, source, works_votes, expired_votes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sample', ?, 0, ?)`);
  const insertReport = db.prepare(`INSERT INTO reports (id, product_id, platform, listing_id, paid_cents, listed_cents,
    how_note, nickname, source, helpful_votes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'sample', ?, ?)`);

  db.transaction(() => {
    for (const p of PRODUCTS) {
      insertProduct.run(p.id, p.name, p.brand, p.category, p.emoji, p.keywords, at(-120));
      for (const l of p.listings) {
        const listingId = `${p.id}-${l.platform}`;
        insertListing.run(listingId, p.id, l.platform, `sample-${listingId}`, sellerIdOf(l.platform, l.seller), l.seller,
          l.mall ? 1 : 0, cents(l.price), cents(l.ship ?? 0), PLATFORMS[l.platform].searchUrl(p.name), at(0));
        // 90 days of history, one point every 3 days: prices hold, occasionally step, dip on
        // double-date sales (9.9, 10.10, 11.11), and end at today's price.
        const rand = rng(listingId);
        let factor = 1.03 + rand() * 0.06;
        for (let d = 90; d >= 3; d -= 3) {
          const day = new Date(now.getTime() - d * DAY);
          if (rand() < 0.18) factor = Math.max(1, factor - 0.01 - rand() * 0.02);
          const sg = new Date(day.getTime() + 8 * 3600_000);
          const saleDay = Math.abs(sg.getUTCDate() - (sg.getUTCMonth() + 1)) <= 1 && sg.getUTCMonth() >= 8;
          const price = cents(l.price) * (saleDay ? factor - 0.1 : factor);
          insertPoint.run(listingId, Math.round(price / 10) * 10, iso(day));
        }
        insertPoint.run(listingId, cents(l.price), at(0));
      }
    }
    for (const v of VOUCHERS) {
      insertVoucher.run(v.id, v.platform, v.title, v.slot, v.kind,
        v.amount !== undefined ? cents(v.amount) : null,
        v.percent !== undefined ? v.percent * 100 : null,
        v.cap !== undefined ? cents(v.cap) : null,
        cents(v.min), v.seller ?? null, v.mallOnly ? 1 : 0, v.newUserOnly ? 1 : 0, v.card ?? null,
        at(-2), at(v.days), v.daily ? 1 : 0, PLATFORMS[v.platform].home,
        v.steps ?? PLATFORMS[v.platform].voucherHint, v.needsClaim === false ? 0 : 1,
        Math.floor(rng(v.id)() * 40), at(-2));
    }
    seedSpots(db, now);
    REPORTS.forEach((r, i) => {
      insertReport.run(`sample-r${i + 1}`, r.product, r.platform, `${r.product}-${r.platform}`, cents(r.paid),
        cents(r.listed), r.note, r.nick, Math.floor(rng(r.nick)() * 30), at(-r.daysAgo));
    });
  })();
}
