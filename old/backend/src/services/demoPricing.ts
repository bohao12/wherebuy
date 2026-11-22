import type { VoucherObservation } from '../models/voucher';
import type { Basket, PricingRule } from './basketOptimizer';
import type { SingaporePlatform } from '../platforms';

export function demoBasket(platform: SingaporePlatform): Basket {
  return { platform, currency: 'SGD', channel: 'web', shippingCents: 300, feesCents: 0,
    items: [{ id: 'demo-item', sellerId: 'demo-shop', unitPriceCents: 8000, quantity: 1 }] };
}

/** Fixture rules, never inferred or applied to a live platform voucher. */
export function attachDemoPricing(voucher: VoucherObservation): VoucherObservation {
  if (voucher.source !== 'demo') return voucher;
  const group = voucher.platformVoucherId;
  if (!['demo-shop', 'demo-platform', 'demo-shipping'].includes(group || '')) return voucher;
  const rule: PricingRule = {
    id: voucher.fingerprint!, label: voucher.description, platform: voucher.platform as SingaporePlatform,
    currency: 'SGD', verified: true, accountEligible: true, available: true,
    kind: group === 'demo-platform' ? 'percentage' : group === 'demo-shipping' ? 'shipping' : 'amount',
    amountCents: group === 'demo-shop' ? 500 : group === 'demo-shipping' ? 500 : 0,
    basisPoints: group === 'demo-platform' ? 1000 : 0,
    capCents: group === 'demo-platform' ? 1200 : null,
    minSpendCents: group === 'demo-shop' ? 4000 : group === 'demo-platform' ? 6000 : 2000,
    minimumBasis: 'original', discountBasis: 'remaining', sellerIds: null, itemIds: null,
    channels: ['web', 'app'], paymentMethods: null, startsAt: null, endsAt: null,
    requiresClaim: true, claimed: ['claimed', 'already_claimed'].includes(voucher.status || ''),
    exclusiveGroup: group!, stackableWith: ['demo-shop', 'demo-platform', 'demo-shipping'], excludes: [],
    order: group === 'demo-shop' ? 1 : group === 'demo-platform' ? 2 : 3,
  };
  return { ...voucher, pricingRule: rule };
}
