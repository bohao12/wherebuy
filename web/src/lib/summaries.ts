import type { ProductSummary } from '@/components/ProductCard';
import { compareListings } from './pricing';
import type { Repo } from './repo';
import type { Product, ShopperProfile, Voucher } from './types';

export const GUEST: ShopperProfile = { cards: [], newUserOn: [] };

/** Best price for a shopper with no cards and no new-user status: the price anyone can get. */
export function summarize(repo: Repo, products: Product[], vouchers: Voucher[], now: Date): ProductSummary[] {
  return products.map(product => {
    const listings = repo.listingsFor(product.id);
    const quotes = compareListings(listings, vouchers, GUEST, { now });
    return {
      product,
      best: quotes[0],
      highestListedCents: listings.length ? Math.max(...listings.map(l => l.priceCents)) : undefined,
      storeCount: listings.length,
    };
  });
}
