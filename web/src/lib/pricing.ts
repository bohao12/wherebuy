import type {
  AppliedVoucher, Listing, PriceQuote, ShopperProfile, StackSlot, Voucher,
} from './types';

export interface QuoteOptions {
  now: Date;
  quantity?: number;
}

/** Checkout order: merchandise discounts first, then shipping, then cashback after payment. */
const MERCHANDISE_SLOTS: StackSlot[] = ['shop', 'platform', 'payment'];
const SLOT_ORDER: StackSlot[] = [...MERCHANDISE_SLOTS, 'shipping', 'cashback'];

/** Keeps the search small even when a platform has many vouchers in one slot. */
const MAX_PER_SLOT = 12;

/** Community says it no longer works: at least 3 "expired" votes and more than "works" votes. */
export function isReportedDead(v: Pick<Voucher, 'worksVotes' | 'expiredVotes'>): boolean {
  return v.expiredVotes >= 3 && v.expiredVotes > v.worksVotes;
}

export function isActive(v: Pick<Voucher, 'startsAt' | 'endsAt'>, now: Date): boolean {
  if (v.startsAt && new Date(v.startsAt) > now) return false;
  if (v.endsAt && new Date(v.endsAt) < now) return false;
  return true;
}

/** Can this shopper use this voucher on this listing at all (ignoring minimum spend)? */
export function canUse(v: Voucher, l: Listing, profile: ShopperProfile, now: Date): boolean {
  if (v.platform !== l.platform) return false;
  if (!isActive(v, now) || isReportedDead(v)) return false;
  if (v.sellerId && v.sellerId !== l.sellerId) return false;
  if (v.mallOnly && !l.isMall) return false;
  if (v.newUserOnly && !profile.newUserOn.includes(l.platform)) return false;
  if (v.cardId && !profile.cards.includes(v.cardId)) return false;
  return true;
}

export function discountOn(v: Voucher, baseCents: number): number {
  let off = v.kind === 'percent'
    ? Math.floor((baseCents * (v.percentBps ?? 0)) / 10000)
    : v.amountCents ?? 0;
  if (v.capCents !== undefined) off = Math.min(off, v.capCents);
  return Math.max(0, Math.min(off, baseCents));
}

type Combo = Partial<Record<StackSlot, Voucher>>;

/** Prices one combination, or returns null if a minimum spend is not met at its turn. */
function evaluate(l: Listing, quantity: number, combo: Combo): PriceQuote | null {
  let merchandise = l.priceCents * quantity;
  let shipping = l.shippingCents;
  const applied: AppliedVoucher[] = [];

  for (const slot of MERCHANDISE_SLOTS) {
    const v = combo[slot];
    if (!v) continue;
    // Platforms check each minimum spend against the subtotal left after earlier vouchers.
    if (merchandise < v.minSpendCents) return null;
    const saving = discountOn(v, merchandise);
    merchandise -= saving;
    applied.push({ voucher: v, savingCents: saving });
  }

  const ship = combo.shipping;
  if (ship) {
    if (merchandise < ship.minSpendCents) return null;
    const saving = discountOn(ship, shipping);
    shipping -= saving;
    applied.push({ voucher: ship, savingCents: saving });
  }

  const payNow = merchandise + shipping;
  let cashback = 0;
  const cb = combo.cashback;
  if (cb) {
    if (payNow < cb.minSpendCents) return null;
    cashback = discountOn(cb, payNow);
    applied.push({ voucher: cb, savingCents: cashback });
  }

  return {
    listing: l,
    quantity,
    merchandiseCents: l.priceCents * quantity,
    shippingCents: l.shippingCents,
    applied,
    payNowCents: payNow,
    cashbackCents: cashback,
    effectiveCents: payNow - cashback,
  };
}

function better(a: PriceQuote, b: PriceQuote): boolean {
  if (a.effectiveCents !== b.effectiveCents) return a.effectiveCents < b.effectiveCents;
  if (a.payNowCents !== b.payNowCents) return a.payNowCents < b.payNowCents;
  return a.applied.length < b.applied.length; // fewer vouchers to claim for the same price
}

/**
 * Best price for one listing: tries every allowed combination (at most one voucher per slot,
 * including "none") and keeps the cheapest. Exhaustive, so it never misses a better stack the
 * way "take the biggest voucher first" does.
 */
export function quoteListing(
  l: Listing, vouchers: Voucher[], profile: ShopperProfile, opts: QuoteOptions,
): PriceQuote {
  const quantity = Math.max(1, Math.floor(opts.quantity ?? 1));
  const bySlot = new Map<StackSlot, Voucher[]>();
  const maxBase = l.priceCents * quantity + l.shippingCents;
  for (const v of vouchers) {
    if (!canUse(v, l, profile, opts.now)) continue;
    const list = bySlot.get(v.slot) ?? [];
    list.push(v);
    bySlot.set(v.slot, list);
  }
  for (const [slot, list] of bySlot) {
    list.sort((a, b) => discountOn(b, maxBase) - discountOn(a, maxBase));
    bySlot.set(slot, list.slice(0, MAX_PER_SLOT));
  }

  let best = evaluate(l, quantity, {})!;
  const combo: Combo = {};
  const walk = (i: number) => {
    if (i === SLOT_ORDER.length) {
      const q = evaluate(l, quantity, combo);
      if (q && better(q, best)) best = q;
      return;
    }
    const slot = SLOT_ORDER[i];
    walk(i + 1); // no voucher in this slot
    for (const v of bySlot.get(slot) ?? []) {
      combo[slot] = v;
      walk(i + 1);
    }
    delete combo[slot];
  };
  walk(0);
  return best;
}

/** Quotes every listing and sorts cheapest first. */
export function compareListings(
  listings: Listing[], vouchers: Voucher[], profile: ShopperProfile, opts: QuoteOptions,
): PriceQuote[] {
  return listings
    .map(l => quoteListing(l, vouchers, profile, opts))
    .sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
}

export interface UnusedReason {
  voucher: Voucher;
  reason: 'min_spend' | 'better_in_slot' | 'not_combinable' | 'not_eligible' | 'no_effect';
  /** For min_spend: how much more the shopper would need to spend. */
  shortCents?: number;
}

/** Why each voucher was left out of the best stack, so the calculator can explain itself. */
export function explainUnused(
  l: Listing, vouchers: Voucher[], profile: ShopperProfile, opts: QuoteOptions, quote: PriceQuote,
): UnusedReason[] {
  const used = new Set(quote.applied.map(a => a.voucher.id));
  const usedSlots = new Set(quote.applied.map(a => a.voucher.slot));
  return vouchers.filter(v => !used.has(v.id)).map((v): UnusedReason => {
    if (!canUse(v, l, profile, opts.now)) return { voucher: v, reason: 'not_eligible' };
    const base = v.slot === 'cashback' ? quote.payNowCents : quote.merchandiseCents;
    if (base < v.minSpendCents) return { voucher: v, reason: 'min_spend', shortCents: v.minSpendCents - base };
    const target = v.slot === 'shipping' ? quote.shippingCents : base;
    if (discountOn(v, target) === 0) return { voucher: v, reason: 'no_effect' };
    if (usedSlots.has(v.slot)) return { voucher: v, reason: 'better_in_slot' };
    return { voucher: v, reason: 'not_combinable' };
  });
}
