import { describe, expect, test } from 'vitest';
import { compareListings, explainUnused, quoteListing } from './pricing';
import { guest, listing, NOW, voucher } from '@/test/factories';

const opts = { now: NOW };

describe('quoteListing', () => {
  test('with no vouchers, pay the listed price plus shipping', () => {
    const q = quoteListing(listing({ priceCents: 8000, shippingCents: 300 }), [], guest, opts);
    expect(q.payNowCents).toBe(8300);
    expect(q.effectiveCents).toBe(8300);
    expect(q.applied).toEqual([]);
  });

  test('quantity multiplies the merchandise price, not shipping', () => {
    const q = quoteListing(listing({ priceCents: 1000, shippingCents: 200 }), [], guest, { ...opts, quantity: 3 });
    expect(q.merchandiseCents).toBe(3000);
    expect(q.payNowCents).toBe(3200);
  });

  test('applies a fixed voucher when the minimum spend is met', () => {
    const v = voucher({ amountCents: 500, minSpendCents: 4000 });
    const q = quoteListing(listing({ priceCents: 8000 }), [v], guest, opts);
    expect(q.payNowCents).toBe(7500);
    expect(q.applied.map(a => a.voucher.id)).toEqual([v.id]);
  });

  test('skips a voucher whose minimum spend is not met', () => {
    const v = voucher({ amountCents: 500, minSpendCents: 9000 });
    const q = quoteListing(listing({ priceCents: 8000 }), [v], guest, opts);
    expect(q.payNowCents).toBe(8000);
  });

  test('caps percentage discounts', () => {
    const v = voucher({ kind: 'percent', percentBps: 2000, capCents: 800, amountCents: undefined });
    const q = quoteListing(listing({ priceCents: 8000 }), [v], guest, opts);
    expect(q.payNowCents).toBe(7200);
  });

  test('picks the voucher that saves most, not the biggest percentage', () => {
    const pct = voucher({ kind: 'percent', percentBps: 2000, capCents: 800, amountCents: undefined });
    const flat = voucher({ amountCents: 1000, minSpendCents: 6000 });
    const q = quoteListing(listing({ priceCents: 8000 }), [pct, flat], guest, opts);
    expect(q.applied.map(a => a.voucher.id)).toEqual([flat.id]);
    expect(q.payNowCents).toBe(7000);
  });

  test('stacks one voucher from each slot', () => {
    const shop = voucher({ slot: 'shop', sellerId: 'seller-a', amountCents: 500 });
    const platform = voucher({ slot: 'platform', amountCents: 300 });
    const ship = voucher({ slot: 'shipping', amountCents: 300 });
    const q = quoteListing(listing({ priceCents: 8000, shippingCents: 300 }), [shop, platform, ship], guest, opts);
    expect(q.payNowCents).toBe(8000 + 300 - 500 - 300 - 300);
    expect(q.applied).toHaveLength(3);
  });

  test('checks later minimum spends against the price after earlier discounts', () => {
    // S$62 item. Shop voucher S$5 off drops it to S$57, below the platform voucher's S$60 minimum.
    // Using both is impossible; platform alone (S$52) beats shop alone (S$57).
    const shop = voucher({ slot: 'shop', sellerId: 'seller-a', amountCents: 500, minSpendCents: 4000 });
    const platform = voucher({ slot: 'platform', amountCents: 1000, minSpendCents: 6000 });
    const q = quoteListing(listing({ priceCents: 6200 }), [shop, platform], guest, opts);
    expect(q.applied.map(a => a.voucher.id)).toEqual([platform.id]);
    expect(q.payNowCents).toBe(5200);
  });

  test('shipping vouchers never discount more than the shipping fee', () => {
    const ship = voucher({ slot: 'shipping', amountCents: 500 });
    const q = quoteListing(listing({ priceCents: 2000, shippingCents: 199 }), [ship], guest, opts);
    expect(q.payNowCents).toBe(2000);
    expect(q.applied[0].savingCents).toBe(199);
  });

  test('cashback lowers the effective price but not what you pay now', () => {
    const cb = voucher({ slot: 'cashback', kind: 'percent', percentBps: 500, capCents: 1000, amountCents: undefined, needsClaim: false });
    const q = quoteListing(listing({ priceCents: 8000 }), [cb], guest, opts);
    expect(q.payNowCents).toBe(8000);
    expect(q.cashbackCents).toBe(400);
    expect(q.effectiveCents).toBe(7600);
  });

  test('card promos need the card in the shopper profile', () => {
    const promo = voucher({ slot: 'payment', cardId: 'dbs-cc', amountCents: 800 });
    const l = listing({ priceCents: 8000 });
    expect(quoteListing(l, [promo], guest, opts).payNowCents).toBe(8000);
    expect(quoteListing(l, [promo], { cards: ['dbs-cc'], newUserOn: [] }, opts).payNowCents).toBe(7200);
  });

  test('new-user vouchers need the shopper to be new on that platform', () => {
    const nu = voucher({ newUserOnly: true, amountCents: 1500 });
    const l = listing({ priceCents: 8000 });
    expect(quoteListing(l, [nu], guest, opts).payNowCents).toBe(8000);
    expect(quoteListing(l, [nu], { cards: [], newUserOn: ['shopee'] }, opts).payNowCents).toBe(6500);
  });

  test('mall-only vouchers skip non-mall sellers', () => {
    const mall = voucher({ mallOnly: true, amountCents: 1000 });
    expect(quoteListing(listing({ isMall: false }), [mall], guest, opts).applied).toEqual([]);
    expect(quoteListing(listing({ isMall: true }), [mall], guest, opts).applied).toHaveLength(1);
  });

  test('shop vouchers only apply to their own seller', () => {
    const shop = voucher({ slot: 'shop', sellerId: 'seller-b', amountCents: 500 });
    expect(quoteListing(listing({ sellerId: 'seller-a' }), [shop], guest, opts).applied).toEqual([]);
  });

  test('ignores vouchers for other platforms', () => {
    const laz = voucher({ platform: 'lazada', amountCents: 500 });
    expect(quoteListing(listing({ platform: 'shopee' }), [laz], guest, opts).applied).toEqual([]);
  });

  test('ignores vouchers outside their valid dates', () => {
    const expired = voucher({ endsAt: '2026-11-21T23:59:59+08:00' });
    const future = voucher({ startsAt: '2026-11-25T00:00:00+08:00' });
    expect(quoteListing(listing(), [expired, future], guest, opts).applied).toEqual([]);
  });

  test('ignores vouchers the community has reported as dead', () => {
    const dead = voucher({ worksVotes: 1, expiredVotes: 4 });
    expect(quoteListing(listing(), [dead], guest, opts).applied).toEqual([]);
  });

  test('never goes below zero', () => {
    const big = voucher({ amountCents: 99999 });
    expect(quoteListing(listing({ priceCents: 500 }), [big], guest, opts).payNowCents).toBe(0);
  });
});

describe('compareListings', () => {
  test('ranks listings by effective price after vouchers', () => {
    const shopee = listing({ platform: 'shopee', priceCents: 8000 });
    const lazada = listing({ platform: 'lazada', priceCents: 7800 });
    const shopeeVoucher = voucher({ platform: 'shopee', amountCents: 1000 });
    const ranked = compareListings([lazada, shopee], [shopeeVoucher], guest, opts);
    expect(ranked.map(q => q.listing.platform)).toEqual(['shopee', 'lazada']);
    expect(ranked[0].effectiveCents).toBe(7000);
  });
});

describe('explainUnused', () => {
  test('says how much more to spend when a minimum is not met', () => {
    const l = listing({ priceCents: 5700 });
    const v = voucher({ amountCents: 1000, minSpendCents: 6000 });
    const q = quoteListing(l, [v], guest, opts);
    expect(explainUnused(l, [v], guest, opts, q)).toEqual([{ voucher: v, reason: 'min_spend', shortCents: 300 }]);
  });

  test('says when a better voucher took the same slot', () => {
    const l = listing({ priceCents: 8000 });
    const small = voucher({ amountCents: 300 });
    const big = voucher({ amountCents: 900 });
    const q = quoteListing(l, [small, big], guest, opts);
    expect(explainUnused(l, [small, big], guest, opts, q)).toEqual([{ voucher: small, reason: 'better_in_slot' }]);
  });

  test('says when the shopper is not eligible', () => {
    const l = listing();
    const card = voucher({ slot: 'payment', cardId: 'dbs' });
    const q = quoteListing(l, [card], guest, opts);
    expect(explainUnused(l, [card], guest, opts, q)[0].reason).toBe('not_eligible');
  });

  test('says when vouchers cannot be combined because an earlier one drops the subtotal', () => {
    const l = listing({ priceCents: 6200 });
    const shop = voucher({ slot: 'shop', sellerId: 'seller-a', amountCents: 500, minSpendCents: 4000 });
    const platform = voucher({ slot: 'platform', amountCents: 1000, minSpendCents: 6000 });
    const q = quoteListing(l, [shop, platform], guest, opts);
    expect(explainUnused(l, [shop, platform], guest, opts, q)).toEqual([{ voucher: shop, reason: 'not_combinable' }]);
  });

  test('says when a voucher would save nothing, like free shipping on a free-shipping item', () => {
    const l = listing({ priceCents: 8000, shippingCents: 0 });
    const ship = voucher({ slot: 'shipping', amountCents: 300 });
    const q = quoteListing(l, [ship], guest, opts);
    expect(explainUnused(l, [ship], guest, opts, q)).toEqual([{ voucher: ship, reason: 'no_effect' }]);
  });
});
