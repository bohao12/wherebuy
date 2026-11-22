import type { PlatformId, StackSlot } from './types';

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  /** CSS colour for identity marks (dots, chart lines). Never used for text. */
  color: string;
  home: string;
  searchUrl: (q: string) => string;
  /** Where vouchers usually live in the app. Shown as a hint; menus change, so keep it short. */
  voucherHint: string;
}

const enc = encodeURIComponent;

export const PLATFORMS: Record<PlatformId, PlatformInfo> = {
  shopee: {
    id: 'shopee', name: 'Shopee', color: 'var(--p-shopee)', home: 'https://shopee.sg/',
    searchUrl: q => `https://shopee.sg/search?keyword=${enc(q)}`,
    voucherHint: 'Shopee app → Me → My Vouchers → Get more vouchers',
  },
  lazada: {
    id: 'lazada', name: 'Lazada', color: 'var(--p-lazada)', home: 'https://www.lazada.sg/',
    searchUrl: q => `https://www.lazada.sg/catalog/?q=${enc(q)}`,
    voucherHint: 'Lazada app → Account → Vouchers → Collect more',
  },
  amazon: {
    id: 'amazon', name: 'Amazon.sg', color: 'var(--p-amazon)', home: 'https://www.amazon.sg/',
    searchUrl: q => `https://www.amazon.sg/s?k=${enc(q)}`,
    voucherHint: 'Amazon app → Deals → Coupons → Clip coupon',
  },
  taobao: {
    id: 'taobao', name: 'Taobao', color: 'var(--p-taobao)', home: 'https://world.taobao.com/',
    searchUrl: q => `https://s.taobao.com/search?q=${enc(q)}`,
    voucherHint: 'Taobao app → 我的淘宝 → 红包卡券 / store page → 领券',
  },
  qoo10: {
    id: 'qoo10', name: 'Qoo10', color: 'var(--p-qoo10)', home: 'https://www.qoo10.sg/',
    searchUrl: q => `https://www.qoo10.sg/s/${enc(q)}`,
    voucherHint: 'Qoo10 app → My Qoo10 → Coupons → Get coupons',
  },
};

export const PLATFORM_IDS = Object.keys(PLATFORMS) as PlatformId[];

export function isPlatformId(x: unknown): x is PlatformId {
  return typeof x === 'string' && x in PLATFORMS;
}

/** Cards and wallets that commonly carry checkout promos in Singapore. */
export const CARDS = [
  { id: 'dbs', name: 'DBS / POSB card' },
  { id: 'uob', name: 'UOB card' },
  { id: 'ocbc', name: 'OCBC card' },
  { id: 'citi', name: 'Citi card' },
  { id: 'hsbc', name: 'HSBC card' },
  { id: 'amex', name: 'American Express' },
  { id: 'trust', name: 'Trust card' },
  { id: 'shopeepay', name: 'ShopeePay / SPayLater' },
  { id: 'lazwallet', name: 'Lazada Wallet' },
  { id: 'grabpay', name: 'GrabPay' },
] as const;

export const SLOT_LABEL: Record<StackSlot, string> = {
  shop: 'Shop voucher',
  platform: 'Platform voucher',
  payment: 'Card / wallet promo',
  shipping: 'Shipping voucher',
  cashback: 'Cashback',
};
