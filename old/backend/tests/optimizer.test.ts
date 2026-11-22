import test from 'node:test';
import assert from 'node:assert/strict';
import { optimizeBasket, type Basket, type PricingRule } from '../src/services/basketOptimizer';

const basket: Basket = { platform: 'shopee', currency: 'SGD', channel: 'web', shippingCents: 300, feesCents: 0,
  items: [{ id: 'a', sellerId: 'shop-a', unitPriceCents: 8000, quantity: 1 }] };
const now = new Date('2026-10-01T00:00:00Z');
function rule(id: string, overrides: Partial<PricingRule> = {}): PricingRule {
  return { id, label: id, platform: 'shopee', currency: 'SGD', verified: true, accountEligible: true,
    available: true, kind: 'amount', amountCents: 1000, basisPoints: 0, capCents: null,
    minSpendCents: 0, minimumBasis: 'original', discountBasis: 'remaining', sellerIds: null,
    itemIds: null, channels: ['web'], paymentMethods: null, startsAt: null, endsAt: null,
    requiresClaim: true, claimed: true, exclusiveGroup: 'platform', stackableWith: [], excludes: [], order: 1, ...overrides };
}

test('exact search beats largest percentage when its cap is worse', () => {
  const result = optimizeBasket(basket, [rule('20%', { kind: 'percentage', basisPoints: 2000, capCents: 800 }),
    rule('ten', { minSpendCents: 6000, order: 2 })], now);
  assert.equal(result.payableCents, 7300);
  assert.deepEqual(result.selected.map(r => r.id), ['ten']);
});

test('order-dependent thresholds require skipping an earlier otherwise valid discount', () => {
  const result = optimizeBasket({ ...basket, items: [{ ...basket.items[0], unitPriceCents: 10000 }] }, [
    rule('shop', { amountCents: 2000, exclusiveGroup: 'shop', stackableWith: ['platform'] }),
    rule('platform', { amountCents: 3000, minSpendCents: 9000, minimumBasis: 'remaining', stackableWith: ['shop'], order: 2 }),
  ], now);
  assert.equal(result.savingsCents, 3000);
  assert.deepEqual(result.selected.map(r => r.id), ['platform']);
});

test('valid stacking applies percentage to remaining merchandise and caps shipping at its cost', () => {
  const result = optimizeBasket(basket, [
    rule('shop', { amountCents: 500, exclusiveGroup: 'shop', stackableWith: ['platform', 'shipping'] }),
    rule('platform', { kind: 'percentage', basisPoints: 1000, stackableWith: ['shop', 'shipping'], order: 2 }),
    rule('ship', { kind: 'shipping', amountCents: 500, exclusiveGroup: 'shipping', stackableWith: ['shop', 'platform'], order: 3 }),
  ], now);
  assert.equal(result.payableCents, 6750);
  assert.deepEqual(result.selected.map(r => r.savingsCents), [500, 750, 300]);
  assert.equal(result.checkoutVerified, false);
});

test('unknown and asymmetric stacking permissions never create an invented stack', () => {
  const result = optimizeBasket(basket, [
    rule('shop', { exclusiveGroup: 'shop', stackableWith: ['platform'] }),
    rule('platform', { amountCents: 1500, order: 2 }),
  ], now);
  assert.equal(result.savingsCents, 1500);
  assert.equal(result.selected.length, 1);
});

test('conflicts prevent combinations even when groups mutually allow stacking', () => {
  const result = optimizeBasket(basket, [
    rule('a', { exclusiveGroup: 'shop', stackableWith: ['platform'], excludes: ['b'] }),
    rule('b', { stackableWith: ['shop'], order: 2 }),
  ], now);
  assert.equal(result.selected.length, 1);
});

test('seller and SKU scope govern both minimum spend and discounted subtotal', () => {
  const scoped = { ...basket, items: [...basket.items, { id: 'b', sellerId: 'shop-b', unitPriceCents: 2000, quantity: 2 }] };
  const result = optimizeBasket(scoped, [rule('b', { kind: 'percentage', basisPoints: 5000,
    sellerIds: ['shop-b'], itemIds: ['b'], minSpendCents: 4000 })], now);
  assert.equal(result.savingsCents, 2000);
  const rejected = optimizeBasket(scoped, [rule('b', { sellerIds: ['shop-b'], minSpendCents: 5000 })], now);
  assert.equal(rejected.excluded[0].reason, 'minimum_spend_not_met');
});

test('unverified, unclaimed, unavailable, account and channel/payment restrictions are excluded', () => {
  const overrides: Partial<PricingRule>[] = [{ verified: false }, { claimed: false }, { available: false },
    { accountEligible: null }, { channels: ['app'] }, { paymentMethods: ['card-x'] }, { platform: 'lazada' }];
  const result = optimizeBasket(basket, overrides.map((o, i) => rule(String(i), { ...o, order: i })), now);
  assert.equal(result.savingsCents, 0);
  assert.equal(result.excluded.length, overrides.length);
});

test('validity timestamps use timezone-aware boundaries and evaluate expiry exclusively', () => {
  const result = optimizeBasket(basket, [rule('expired', { endsAt: '2026-10-01T08:00:00+08:00' }),
    rule('future', { startsAt: '2026-10-01T00:00:01Z', order: 2 })], now);
  assert.deepEqual(result.excluded.map(r => r.reason), ['expired', 'not_started']);
});

test('rounding and discount allocation conserve cents and do not discount fees', () => {
  const result = optimizeBasket({ ...basket, shippingCents: 0, feesCents: 11,
    items: [{ id: 'a', sellerId: 's', quantity: 1, unitPriceCents: 101 }, { id: 'b', sellerId: 's', quantity: 1, unitPriceCents: 102 }] },
    [rule('all', { amountCents: 100000 })], now);
  assert.equal(result.payableCents, 11);
  assert.equal(result.savingsCents, 203);
});

test('unsupported or ambiguous pricing data is rejected rather than guessed', () => {
  assert.throws(() => optimizeBasket(basket, Array.from({ length: 19 }, (_, i) => rule(String(i), { order: i }))));
  assert.throws(() => optimizeBasket(basket, [rule('a'), rule('b')]));
  assert.throws(() => optimizeBasket(basket, [rule('a', { minSpendCents: -1 })]));
  assert.throws(() => optimizeBasket(basket, [rule('a', { sellerIds: undefined })]));
  assert.throws(() => optimizeBasket(basket, [rule('a', { kind: 'shipping', sellerIds: ['s'] })]));
  assert.throws(() => optimizeBasket({ ...basket, items: [...basket.items, ...basket.items] }, []));
});

test('no-voucher baseline remains available', () => {
  const result = optimizeBasket(basket, [], now);
  assert.equal(result.payableCents, 8300);
  assert.equal(result.evaluatedCombinations, 1);
  assert.deepEqual(result.selected, []);
});
