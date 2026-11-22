// Shared domain types. Money is always integer cents (SGD) to avoid float rounding.

export type PlatformId = 'shopee' | 'lazada' | 'amazon' | 'taobao' | 'qoo10';

/**
 * Where a voucher sits in a platform's checkout. Checkouts let you use at most one
 * voucher per slot, and apply them in this order:
 * shop → platform → payment (card promo) on merchandise, shipping on the delivery fee,
 * then cashback is credited after the order.
 */
export type StackSlot = 'shop' | 'platform' | 'payment' | 'shipping' | 'cashback';

/** fixed: S$X off · percent: X% off (optional cap) */
export type VoucherKind = 'fixed' | 'percent';

export type DataSource = 'sample' | 'community' | 'affiliate';

export interface Voucher {
  id: string;
  platform: PlatformId;
  title: string;
  slot: StackSlot;
  kind: VoucherKind;
  /** Fixed amount off, in cents (kind = fixed). */
  amountCents?: number;
  /** Percent off in basis points, 1000 = 10% (kind = percent). */
  percentBps?: number;
  capCents?: number;
  minSpendCents: number;

  // Eligibility
  /** Shop vouchers: only for this seller. */
  sellerId?: string;
  /** Only official stores (Shopee Mall / LazMall). */
  mallOnly?: boolean;
  /** Only for accounts that have never ordered on this platform. */
  newUserOnly?: boolean;
  /** Payment promos: only when paying with this card / wallet. */
  cardId?: string;
  /** ISO timestamps. Missing = open-ended. */
  startsAt?: string;
  endsAt?: string;
  /** Claimable again every day (claimed state resets at midnight SGT). */
  resetsDaily?: boolean;

  // Where and how to claim it (no bots: the user claims in the official app)
  claimUrl: string;
  claimSteps: string;
  /** False for promos that apply automatically (e.g. card promos, cashback portals). */
  needsClaim: boolean;

  source: DataSource;
  worksVotes: number;
  expiredVotes: number;
  createdAt: string;
}

export interface Listing {
  id: string;
  productId: string;
  platform: PlatformId;
  sellerId: string;
  sellerName: string;
  isMall: boolean;
  priceCents: number;
  shippingCents: number;
  url: string;
  source: DataSource;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  imageEmoji: string;
  keywords: string;
}

/** What we know about the shopper. Kept on their device, never required. */
export interface ShopperProfile {
  /** Card / wallet ids, see CARDS in platforms.ts. */
  cards: string[];
  /** Platforms where the shopper is still a new user. */
  newUserOn: PlatformId[];
}

export interface AppliedVoucher {
  voucher: Voucher;
  savingCents: number;
}

export interface PriceQuote {
  listing: Listing;
  quantity: number;
  merchandiseCents: number;
  shippingCents: number;
  applied: AppliedVoucher[];
  /** What the shopper pays at checkout. */
  payNowCents: number;
  cashbackCents: number;
  /** payNow - cashback: the number listings are ranked by. */
  effectiveCents: number;
}

export interface PriceReport {
  id: string;
  productId: string;
  platform: PlatformId;
  listingId?: string;
  paidCents: number;
  listedCents?: number;
  howNote: string;
  nickname: string;
  source: DataSource;
  helpfulVotes: number;
  createdAt: string;
  /** Screenshot of the checkout as proof (community reports). */
  proofId?: string;
}

export interface PricePoint {
  listingId: string;
  priceCents: number;
  observedAt: string;
}

/** When a voucher place (活动入口) has something to claim. */
export type SpotSchedule = 'daily' | 'window' | 'dates' | 'anytime';

/** A place inside a shopping app where vouchers show up, e.g. Shopee Live or the payday page. */
export interface Spot {
  id: string;
  platform: PlatformId;
  name: string;
  /** Tap path inside the app, e.g. "Me → My Vouchers → Get more vouchers". Community-editable. */
  path: string;
  /** Optional https link on the platform that opens the place (or the app). */
  url?: string;
  /** What you usually get there. */
  what: string;
  schedule: SpotSchedule;
  /** For 'window': SG hours, start inclusive, end exclusive (20, 22 = 8–10pm). */
  startHour?: number;
  endHour?: number;
  /** For 'dates' (and optionally 'window'): days of month like "25,26,27", or "double" for 9.9, 10.10… */
  days?: string;
  source: DataSource;
  okVotes: number;
  editedAt?: string;
  createdAt: string;
}

export interface SpotFind {
  id: string;
  spotId: string;
  note: string;
  createdAt: string;
}
