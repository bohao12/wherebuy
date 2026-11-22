import { createHash } from 'node:crypto';
import type { SingaporePlatform } from '../platforms';
import type { PricingRule } from '../services/basketOptimizer';

export type ClaimStatus = 'discovered' | 'claiming' | 'claimed' | 'already_claimed' | 'unavailable' | 'claim_failed' | 'claim_unknown';

/** An observation, not proof of ownership, applicability, or successful redemption. */
export interface VoucherObservation {
  code?: string;
  description: string;
  value: string;
  platform: string;
  sourceUrl?: string;
  source?: 'web_dom' | 'demo';
  currency?: 'SGD';
  status?: ClaimStatus;
  platformVoucherId?: string;
  claimEvidence?: { result: ClaimStatus; observedAt: string; beforeLabel?: string; afterLabel?: string; detail: string };
  pricingRule?: PricingRule;
  eligibility?: 'unknown';
  kind?: 'amount' | 'percentage' | 'shipping' | 'unknown';
  amountCents?: number;
  percent?: number;
  minSpendCents?: number;
  capCents?: number;
  rawText?: string;
  fingerprint?: string;
}

const money = '(?:S\\$|SGD\\s*|\\$)\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)';
const cents = (value: string) => Math.round(Number(value.replace(/,/g, '')) * 100);

export function parseVoucher(raw: string, platform: SingaporePlatform, sourceUrl: string,
  source: 'web_dom' | 'demo' = 'web_dom'): VoucherObservation | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text || text.length > 1200 || !/\b(voucher|coupon|claim|collect|redeem)\b/i.test(text)) return null;
  if (/US\$|\b(?:USD|MYR|CNY|RMB|IDR|THB|PHP)\b|\bRM\s*\d|[¥￥]/i.test(text)) return null;
  const amount = text.match(new RegExp(`${money}\\s*(?:off|discount)`, 'i'));
  const percent = text.match(/(\d+(?:\.\d+)?)\s*%\s*(?:off|discount|cashback)/i);
  if (percent && (Number(percent[1]) <= 0 || Number(percent[1]) > 100)) return null;
  const shipping = /free shipping|shipping (?:voucher|discount)/i.test(text);
  if (!amount && !percent && !shipping) return null;
  const min = text.match(new RegExp(`min(?:imum)?[.\\s]*(?:spend|purchase)\\s*:?\\s*${money}`, 'i'));
  const cap = text.match(new RegExp(`(?:capped at|cap(?:ped)?\\s*:?|maximum discount)\\s*${money}`, 'i'));
  const code = text.match(/(?:voucher|coupon|promo)\s*code\s*:\s*([A-Z0-9_-]{3,40})\b/i)?.[1];
  const ambiguous = /cashback|up to/i.test(text);
  const kind = ambiguous ? 'unknown' : shipping ? 'shipping' : percent ? 'percentage' : 'amount';
  const value = ambiguous ? 'See terms' : shipping ? 'Shipping offer' : percent ? `${percent[1]}% off` : `S$${amount![1]} off`;
  return {
    platform, sourceUrl, source, currency: 'SGD', status: 'discovered', eligibility: 'unknown',
    description: text, rawText: text, value, kind, code,
    amountCents: kind === 'amount' && amount ? cents(amount[1]) : undefined,
    percent: kind === 'percentage' && percent && Number(percent[1]) <= 100 ? Number(percent[1]) : undefined,
    minSpendCents: min ? cents(min[1]) : /no min(?:imum)?[.\s]*spend/i.test(text) ? 0 : undefined,
    capCents: cap ? cents(cap[1]) : undefined,
    fingerprint: createHash('sha256').update(`${platform}|${source}|${sourceUrl}|${text.toLowerCase()}`).digest('hex'),
  };
}
