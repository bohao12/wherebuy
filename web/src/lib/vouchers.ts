import { isClaimed } from './claims';
import { formatSGD } from './money';
import { isActive, isReportedDead } from './pricing';
import type { ShopperProfile, Voucher } from './types';

/** Short human description: "12% off" + ["Capped at S$15", "Min. spend S$60", …]. */
export function describeVoucher(v: Voucher): { headline: string; conditions: string[] } {
  const amount = v.kind === 'percent' ? `${(v.percentBps ?? 0) / 100}%` : formatSGD(v.amountCents ?? 0);
  const headline =
    v.slot === 'shipping' ? `Up to ${amount} off shipping`
    : v.slot === 'cashback' ? `${amount} cashback`
    : `${amount} off`;
  const conditions: string[] = [];
  if (v.kind === 'percent' && v.capCents !== undefined) conditions.push(`Capped at ${formatSGD(v.capCents)}`);
  if (v.minSpendCents > 0) conditions.push(`Min. spend ${formatSGD(v.minSpendCents)}`);
  if (v.mallOnly) conditions.push('Mall stores only');
  if (v.newUserOnly) conditions.push('New users only');
  return { headline, conditions };
}

/** Rough "how much can this save" for sorting: fixed amount, or the cap, or % of a S$100 basket. */
function potentialCents(v: Voucher): number {
  if (v.kind === 'fixed') return v.amountCents ?? 0;
  return v.capCents ?? Math.floor((10000 * (v.percentBps ?? 0)) / 10000);
}

export interface RunItem {
  voucher: Voucher;
  claimed: boolean;
}

/**
 * Today's voucher run: active, not reported dead, and usable by this shopper (cards, new-user status).
 * Unclaimed first, biggest saving first.
 */
export function runList(
  vouchers: Voucher[], profile: ShopperProfile, claims: Record<string, string>, now: Date,
): RunItem[] {
  return vouchers
    .filter(v => isActive(v, now) && !isReportedDead(v))
    .filter(v => !v.cardId || profile.cards.includes(v.cardId))
    .filter(v => !v.newUserOnly || profile.newUserOn.includes(v.platform))
    .map(v => ({ voucher: v, claimed: isClaimed(v, claims[v.id], now) }))
    .sort((a, b) => Number(a.claimed) - Number(b.claimed) || potentialCents(b.voucher) - potentialCents(a.voucher));
}
