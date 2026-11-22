// Sample voucher places (活动入口). The tap paths are best guesses that users correct in the app.
import type { DB } from './db';
import { PLATFORMS } from './platforms';
import type { PlatformId, SpotSchedule } from './types';

interface SampleSpot {
  id: string;
  platform: PlatformId;
  name: string;
  path: string;
  what: string;
  schedule: SpotSchedule;
  start?: number;
  end?: number;
  days?: string;
}

const SPOTS: SampleSpot[] = [
  { id: 'shopee-voucher-centre', platform: 'shopee', name: 'Voucher centre', path: 'Me → My Vouchers → Get more vouchers', what: 'Platform, free-shipping and category vouchers', schedule: 'daily' },
  { id: 'shopee-live', platform: 'shopee', name: 'Shopee Live', path: 'Live tab → open a stream → voucher bar under the video', what: 'Stream-only shop and platform vouchers', schedule: 'window', start: 20, end: 22 },
  { id: 'shopee-coins', platform: 'shopee', name: 'Daily coins check-in', path: 'Me → Shopee Coins → Check in', what: 'Coins to spend at checkout', schedule: 'daily' },
  { id: 'shopee-mall', platform: 'shopee', name: 'Shopee Mall vouchers', path: 'Home → Shopee Mall → vouchers banner', what: 'Mall-only vouchers', schedule: 'daily' },
  { id: 'shopee-games', platform: 'shopee', name: 'Shopee Games', path: 'Me → Shopee Games → play a game', what: 'Coins and small vouchers', schedule: 'daily' },
  { id: 'shopee-payday', platform: 'shopee', name: 'Payday sale page', path: 'Home → Payday banner → Claim vouchers', what: 'Payday vouchers, often capped %', schedule: 'dates', days: '25,26,27' },
  { id: 'shopee-double-day', platform: 'shopee', name: 'Double-day sale (e.g. 12.12)', path: 'Home → campaign banner → Claim vouchers (new drops at 12am)', what: 'Biggest vouchers of the month', schedule: 'dates', days: 'double' },
  { id: 'shopee-follow-shop', platform: 'shopee', name: 'Follow-shop vouchers', path: 'Store page → Follow → claim follower voucher', what: 'Shop vouchers for new followers', schedule: 'anytime' },
  { id: 'shopee-bank-deals', platform: 'shopee', name: 'Bank & card promos', path: 'Checkout → Payment method → bank promo', what: 'Card discounts at checkout', schedule: 'anytime' },
  { id: 'lazada-collect', platform: 'lazada', name: 'Voucher collection', path: 'Account → Vouchers → Collect more', what: 'Platform and shipping vouchers', schedule: 'daily' },
  { id: 'lazada-live', platform: 'lazada', name: 'LazLive', path: 'Home → LazLive → open a stream → vouchers', what: 'Stream-only vouchers', schedule: 'window', start: 20, end: 22 },
  { id: 'lazada-coins', platform: 'lazada', name: 'Daily coins check-in', path: 'Account → Lazada Coins → Check in', what: 'Coins to spend at checkout', schedule: 'daily' },
  { id: 'lazada-lazmall', platform: 'lazada', name: 'LazMall vouchers', path: 'Home → LazMall → Collect vouchers', what: 'LazMall-only vouchers', schedule: 'daily' },
  { id: 'lazada-payday', platform: 'lazada', name: 'Payday sale page', path: 'Home → Payday banner → Collect', what: 'Payday vouchers', schedule: 'dates', days: '25,26,27' },
  { id: 'lazada-double-day', platform: 'lazada', name: 'Double-day sale (e.g. 12.12)', path: 'Home → campaign banner → Collect vouchers (drops at 12am)', what: 'Biggest vouchers of the month', schedule: 'dates', days: 'double' },
  { id: 'lazada-follow-store', platform: 'lazada', name: 'Store follower vouchers', path: 'Store page → Follow → Collect', what: 'Store vouchers', schedule: 'anytime' },
  { id: 'amazon-coupons', platform: 'amazon', name: 'Coupons page', path: 'Today’s Deals → Coupons → Clip coupon', what: 'Clip-to-save item coupons', schedule: 'anytime' },
  { id: 'amazon-bank-offers', platform: 'amazon', name: 'Bank offers', path: 'Product page → Offers / Payment options', what: 'Card discounts', schedule: 'anytime' },
  { id: 'taobao-coupon-centre', platform: 'taobao', name: '领券中心 coupon centre', path: '我的淘宝 → 红包卡券 → 领券中心', what: 'Platform red packets and coupons', schedule: 'daily' },
  { id: 'taobao-store-coupons', platform: 'taobao', name: 'Store coupons 店铺优惠券', path: 'Store page → 领券', what: 'Store coupons', schedule: 'anytime' },
  { id: 'taobao-double-day', platform: 'taobao', name: '双11 / 双12 events', path: 'Home → event banner → 领红包', what: 'Event red packets', schedule: 'dates', days: 'double' },
  { id: 'qoo10-coupons', platform: 'qoo10', name: 'Coupon zone', path: 'My Qoo10 → Coupons → Get coupons', what: 'Platform and shop coupons', schedule: 'daily' },
  { id: 'qoo10-time-sale', platform: 'qoo10', name: 'Time sale', path: 'Home → Time Sale', what: 'Short timed deals', schedule: 'window', start: 12, end: 14 },
];

/** Inserts the sample voucher places. Safe on a database that already has other data. */
export function seedSpots(db: DB, now: Date): void {
  const insert = db.prepare(`INSERT OR IGNORE INTO spots (id, platform, name, path, url, what, schedule, start_hour,
    end_hour, days, source, ok_votes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sample', 0, ?)`);
  db.transaction(() => {
    for (const s of SPOTS) {
      insert.run(s.id, s.platform, s.name, s.path, PLATFORMS[s.platform].home, s.what, s.schedule,
        s.start ?? null, s.end ?? null, s.days ?? null, now.toISOString());
    }
  })();
}
