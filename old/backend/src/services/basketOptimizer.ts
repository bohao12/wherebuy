import { requirePlatform, type SingaporePlatform } from '../platforms';

export interface Basket {
  platform: SingaporePlatform;
  currency: 'SGD';
  channel: 'web' | 'app';
  paymentMethod?: string;
  items: { id: string; sellerId: string; unitPriceCents: number; quantity: number }[];
  shippingCents: number;
  feesCents: number;
}

/** Complete, reviewed rules. Raw web observations must not silently become these rules. */
export interface PricingRule {
  id: string;
  label: string;
  platform: SingaporePlatform;
  currency: 'SGD';
  verified: boolean;
  accountEligible: boolean | null;
  kind: 'amount' | 'percentage' | 'shipping';
  amountCents: number;
  basisPoints: number;
  capCents: number | null;
  minSpendCents: number;
  minimumBasis: 'original' | 'remaining';
  discountBasis: 'original' | 'remaining';
  // null means explicitly unrestricted, not missing/unknown.
  sellerIds: string[] | null;
  itemIds: string[] | null;
  channels: ('web' | 'app')[];
  paymentMethods: string[] | null;
  startsAt: string | null;
  endsAt: string | null;
  available: boolean | null;
  requiresClaim: boolean;
  claimed: boolean;
  exclusiveGroup: string;
  // Both rules must explicitly allow the other's group. [] means standalone only.
  stackableWith: string[];
  excludes: string[];
  // Unique, specified platform application order; the solver never invents ordering.
  order: number;
}

export interface OptimizationResult {
  baseCents: number;
  payableCents: number;
  savingsCents: number;
  selected: { id: string; label: string; savingsCents: number }[];
  excluded: { id: string; reason: string }[];
  evaluatedCombinations: number;
  guarantee: 'optimal_for_supplied_rules';
  checkoutVerified: false;
  evaluatedAt: string;
}

const record = (value: unknown): Record<string, any> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object.');
  return value as Record<string, any>;
};
function integer(value: unknown, label: string, max = 100_000_000): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > max) throw new Error(`Invalid ${label}.`);
  return value;
}
function name(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 160) throw new Error(`Invalid ${label}.`);
  return value;
}
function strings(value: unknown, label: string, nullable = false): string[] | null {
  if (nullable && value === null) return null;
  if (!Array.isArray(value) || value.length > 40 || value.some(v => typeof v !== 'string' || !v || v.length > 160)) throw new Error(`Invalid ${label}.`);
  return [...new Set(value)];
}
function date(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) throw new Error('Dates must be ISO timestamps with a timezone, or null.');
  return value;
}

export function validateBasket(value: unknown): Basket {
  const b = record(value);
  const platform = requirePlatform(b.platform);
  if (b.currency !== 'SGD' || !['web', 'app'].includes(b.channel)) throw new Error('Use SGD and a web/app basket channel.');
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) throw new Error('Supply 1–30 basket items.');
  const items = b.items.map((value: unknown) => {
    const item = record(value);
    const quantity = integer(item.quantity, 'quantity', 100);
    if (!quantity) throw new Error('Quantity must be positive.');
    return { id: name(item.id, 'item ID'), sellerId: name(item.sellerId, 'seller ID'),
      unitPriceCents: integer(item.unitPriceCents, 'unit price', 1_000_000), quantity };
  });
  if (new Set(items.map((i: Basket['items'][number]) => i.id)).size !== items.length) throw new Error('Basket item IDs must be unique.');
  const total = items.reduce((sum: number, i: Basket['items'][number]) => sum + i.unitPriceCents * i.quantity, 0);
  if (total > 100_000_000) throw new Error('Basket is too large.');
  return { platform, currency: 'SGD', channel: b.channel, items,
    shippingCents: integer(b.shippingCents, 'shipping'), feesCents: integer(b.feesCents, 'fees'),
    paymentMethod: b.paymentMethod === undefined ? undefined : name(b.paymentMethod, 'payment method') };
}

export function validatePricingRules(value: unknown): PricingRule[] {
  if (!Array.isArray(value) || value.length > 18) throw new Error('Exact search supports at most 18 pricing rules.');
  const rules = value.map(value => {
    const r = record(value);
    for (const field of ['verified', 'requiresClaim', 'claimed']) if (typeof r[field] !== 'boolean') throw new Error(`Missing boolean ${field}.`);
    for (const field of ['accountEligible', 'available']) if (r[field] !== null && typeof r[field] !== 'boolean') throw new Error(`Missing ${field}.`);
    if (r.currency !== 'SGD' || !['amount', 'percentage', 'shipping'].includes(r.kind)) throw new Error('Invalid voucher currency or kind.');
    if (![r.minimumBasis, r.discountBasis].every(v => ['original', 'remaining'].includes(v))) throw new Error('Specify discount and minimum-spend bases.');
    const channels = strings(r.channels, 'channels')!;
    if (!channels.length || channels.some(c => !['web', 'app'].includes(c))) throw new Error('Invalid channels.');
    const rule: PricingRule = {
      id: name(r.id, 'voucher ID'), label: name(r.label, 'voucher label'), platform: requirePlatform(r.platform),
      currency: 'SGD', verified: r.verified, accountEligible: r.accountEligible, kind: r.kind,
      amountCents: integer(r.amountCents, 'voucher amount'), basisPoints: integer(r.basisPoints, 'percentage', 10000),
      capCents: r.capCents === null ? null : integer(r.capCents, 'cap'), minSpendCents: integer(r.minSpendCents, 'minimum spend'),
      minimumBasis: r.minimumBasis, discountBasis: r.discountBasis,
      sellerIds: strings(r.sellerIds, 'seller scope', true), itemIds: strings(r.itemIds, 'item scope', true),
      channels: channels as PricingRule['channels'], paymentMethods: strings(r.paymentMethods, 'payment methods', true),
      startsAt: date(r.startsAt), endsAt: date(r.endsAt), available: r.available,
      requiresClaim: r.requiresClaim, claimed: r.claimed, exclusiveGroup: name(r.exclusiveGroup, 'exclusive group'),
      stackableWith: strings(r.stackableWith, 'stacking groups')!, excludes: strings(r.excludes, 'conflicts')!,
      order: integer(r.order, 'application order', 1000),
    };
    if (rule.startsAt && rule.endsAt && Date.parse(rule.startsAt) >= Date.parse(rule.endsAt)) throw new Error('Invalid voucher validity window.');
    if (rule.kind === 'shipping' && (rule.sellerIds !== null || rule.itemIds !== null)) throw new Error('Scoped shipping requires per-seller shipping data; it is not supported by this basket model.');
    return rule;
  });
  if (new Set(rules.map(r => r.id)).size !== rules.length || new Set(rules.map(r => r.order)).size !== rules.length) throw new Error('Voucher IDs and application order numbers must be unique.');
  return rules;
}

/** Exhaustive include/exclude search in the explicitly supplied discount application order. */
export function optimizeBasket(basketInput: unknown, rulesInput: unknown, now = new Date()): OptimizationResult {
  const basket = validateBasket(basketInput);
  const rules = validatePricingRules(rulesInput).sort((a, b) => a.order - b.order);
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid evaluation time.');
  const originals = basket.items.map(i => i.unitPriceCents * i.quantity);
  const baseCents = originals.reduce((s, v) => s + v, 0) + basket.shippingCents + basket.feesCents;
  const excluded: OptimizationResult['excluded'] = [];
  const candidates = rules.filter(r => {
    let reason = '';
    if (r.platform !== basket.platform) reason = 'different_platform';
    else if (!r.verified) reason = 'rules_unverified';
    else if (r.accountEligible !== true) reason = r.accountEligible === false ? 'account_ineligible' : 'account_eligibility_unknown';
    else if (r.available !== true) reason = r.available === false ? 'unavailable' : 'availability_unknown';
    else if (r.requiresClaim && !r.claimed) reason = 'not_claimed';
    else if (!r.channels.includes(basket.channel)) reason = 'wrong_channel';
    else if (r.paymentMethods !== null && (!basket.paymentMethod || !r.paymentMethods.includes(basket.paymentMethod))) reason = 'payment_method_not_eligible';
    else if (r.startsAt && now.getTime() < Date.parse(r.startsAt)) reason = 'not_started';
    else if (r.endsAt && now.getTime() >= Date.parse(r.endsAt)) reason = 'expired';
    else {
      const eligible = basket.items.reduce((sum, item, i) => sum +
        ((r.sellerIds === null || r.sellerIds.includes(item.sellerId)) && (r.itemIds === null || r.itemIds.includes(item.id)) ? originals[i] : 0), 0);
      if (!eligible) reason = 'no_eligible_items';
      else if (eligible < r.minSpendCents) reason = 'minimum_spend_not_met';
    }
    if (reason) excluded.push({ id: r.id, reason });
    return !reason;
  });
  let bestPayable = baseCents;
  let best: OptimizationResult['selected'] = [];
  let evaluated = 0;

  function visit(index: number, remaining: number[], shipping: number,
    selectedRules: PricingRule[], selected: OptimizationResult['selected']) {
    if (index === candidates.length) {
      evaluated++;
      const payable = remaining.reduce((sum, amount) => sum + amount, 0) + shipping + basket.feesCents;
      if (payable < bestPayable || (payable === bestPayable && selected.length < best.length)) {
        bestPayable = payable; best = selected;
      }
      return;
    }
    const rule = candidates[index];
    visit(index + 1, remaining, shipping, selectedRules, selected);
    if (selectedRules.some(other => other.exclusiveGroup === rule.exclusiveGroup ||
      other.excludes.includes(rule.id) || rule.excludes.includes(other.id) ||
      !rule.stackableWith.includes(other.exclusiveGroup) || !other.stackableWith.includes(rule.exclusiveGroup))) return;
    const indices = basket.items.flatMap((item, i) =>
      (rule.sellerIds === null || rule.sellerIds.includes(item.sellerId)) && (rule.itemIds === null || rule.itemIds.includes(item.id)) ? [i] : []);
    const original = indices.reduce((sum, i) => sum + originals[i], 0);
    const current = indices.reduce((sum, i) => sum + remaining[i], 0);
    if ((rule.minimumBasis === 'original' ? original : current) < rule.minSpendCents) return;
    const basis = rule.discountBasis === 'original' ? original : current;
    const requested = rule.kind === 'percentage' ? Math.floor(basis * rule.basisPoints / 10000) : rule.amountCents;
    const discount = Math.min(requested, rule.capCents ?? Infinity, rule.kind === 'shipping' ? shipping : current);
    if (discount <= 0) return;
    const next = [...remaining];
    if (rule.kind !== 'shipping') {
      // Proportional allocation with largest-remainder rounding; ties follow basket order.
      // This explicit convention must match the platform before its rules are marked verified.
      const shares = indices.map(i => ({ i, amount: Number(BigInt(discount) * BigInt(remaining[i]) / BigInt(current)),
        remainder: Number(BigInt(discount) * BigInt(remaining[i]) % BigInt(current)) }));
      let leftover = discount - shares.reduce((sum, share) => sum + share.amount, 0);
      shares.sort((a, b) => b.remainder - a.remainder || a.i - b.i);
      for (const share of shares) { if (leftover > 0) { share.amount++; leftover--; } next[share.i] -= share.amount; }
    }
    visit(index + 1, next, rule.kind === 'shipping' ? shipping - discount : shipping,
      [...selectedRules, rule], [...selected, { id: rule.id, label: rule.label, savingsCents: discount }]);
  }
  visit(0, originals, basket.shippingCents, [], []);
  return { baseCents, payableCents: bestPayable, savingsCents: baseCents - bestPayable, selected: best,
    excluded, evaluatedCombinations: evaluated, guarantee: 'optimal_for_supplied_rules', checkoutVerified: false, evaluatedAt: now.toISOString() };
}
