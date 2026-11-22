import type { Listing, ShopperProfile, Voucher } from '@/lib/types';

let n = 0;

export function listing(over: Partial<Listing> = {}): Listing {
  n++;
  return {
    id: `l${n}`,
    productId: 'p1',
    platform: 'shopee',
    sellerId: 'seller-a',
    sellerName: 'Seller A',
    isMall: false,
    priceCents: 8000,
    shippingCents: 0,
    url: 'https://shopee.sg/x-i.1.2',
    source: 'sample',
    updatedAt: '2026-11-01T00:00:00Z',
    ...over,
  };
}

export function voucher(over: Partial<Voucher> = {}): Voucher {
  n++;
  return {
    id: `v${n}`,
    platform: 'shopee',
    title: `Voucher ${n}`,
    slot: 'platform',
    kind: 'fixed',
    amountCents: 500,
    minSpendCents: 0,
    claimUrl: 'https://shopee.sg/',
    claimSteps: 'Me → My Vouchers',
    needsClaim: true,
    source: 'sample',
    worksVotes: 0,
    expiredVotes: 0,
    createdAt: '2026-11-01T00:00:00Z',
    ...over,
  };
}

export const guest: ShopperProfile = { cards: [], newUserOn: [] };

export const NOW = new Date('2026-11-22T12:00:00+08:00');
