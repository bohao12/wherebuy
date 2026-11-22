'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { compareListings } from '@/lib/pricing';
import { formatSGD } from '@/lib/money';
import { CARDS, PLATFORMS, SLOT_LABEL } from '@/lib/platforms';
import type { Listing, PriceQuote, Voucher } from '@/lib/types';
import { useProfile } from '@/lib/useLocal';
import { PlatformDot } from './ui';

interface Props {
  listings: Listing[];
  vouchers: Voucher[];
  nowIso: string;
}

export function Compare({ listings, vouchers, nowIso }: Props) {
  const [profile] = useProfile();
  const [quantity, setQuantity] = useState(1);
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const quotes = useMemo(
    () => compareListings(listings, vouchers, profile, { now, quantity }),
    [listings, vouchers, profile, now, quantity],
  );

  // Would a card the shopper hasn't told us about make the best price lower?
  const cardHint = useMemo(() => {
    const best = compareListings(listings, vouchers, { ...profile, cards: CARDS.map(c => c.id) }, { now, quantity })[0];
    if (!best || !quotes[0] || best.effectiveCents >= quotes[0].effectiveCents) return null;
    const ids = best.applied.map(a => a.voucher.cardId).filter((c): c is string => !!c && !profile.cards.includes(c));
    return { names: ids.map(id => CARDS.find(c => c.id === id)?.name ?? id), cents: best.effectiveCents };
  }, [listings, vouchers, profile, now, quantity, quotes]);

  if (!quotes.length) {
    return <div className="card p-4 text-sm text-ink-2">No store prices yet. Add one with a product link.</div>;
  }
  const [best, ...rest] = quotes;

  return (
    <div className="flex flex-col gap-6">
      <BestPrice quote={best} quantity={quantity} setQuantity={setQuantity} />

      {cardHint && (
        <Link href="/me" className="-mt-3 flex items-center gap-2 rounded-xl px-1 text-sm text-ink-2 hover:text-ink">
          <span aria-hidden>💳</span>
          <span>With a {cardHint.names.join(' or ')}: <strong className="text-ink tabular">{formatSGD(cardHint.cents)}</strong></span>
          <span className="ml-auto font-semibold underline">Add card</span>
        </Link>
      )}

      {rest.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-bold">Other stores</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {rest.map(q => <StoreRow key={q.listing.id} quote={q} />)}
          </ul>
        </section>
      )}
    </div>
  );
}

function BestPrice({ quote: q, quantity, setQuantity }: { quote: PriceQuote; quantity: number; setQuantity: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const p = PLATFORMS[q.listing.platform];
  const listed = q.merchandiseCents + q.shippingCents;
  const saved = listed - q.effectiveCents;
  return (
    <section className="card p-5" aria-labelledby="best-h">
      <div className="flex items-start justify-between gap-3">
        <div id="best-h" className="text-xs font-semibold uppercase tracking-wide text-good">Best price for you</div>
        <Qty value={quantity} onChange={setQuantity} />
      </div>
      <div className="mt-1 text-4xl font-bold tracking-tight tabular">{formatSGD(q.effectiveCents)}</div>
      <div className="mt-1 flex items-center gap-1.5 text-sm">
        <PlatformDot platform={q.listing.platform} />
        <span className="font-semibold">{p.name}</span>
        <span className="truncate text-muted">· {q.listing.sellerName}{q.listing.isMall ? ' · Mall' : ''}</span>
      </div>
      {saved > 0 && (
        <div className="mt-0.5 text-sm text-ink-2">
          <span className="font-semibold text-good">{formatSGD(saved)} off</span> the listed {formatSGD(listed)}
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <a href={q.listing.url} target="_blank" rel="noopener noreferrer" className="btn flex-1">
          {q.listing.source === 'sample' ? `Find on ${p.name}` : `Buy on ${p.name}`} ↗
        </a>
        <button type="button" className="btn-ghost min-h-10!" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          {open ? 'Hide' : 'How?'}
        </button>
      </div>
      {open && <Breakdown quote={q} />}
    </section>
  );
}

function StoreRow({ quote: q }: { quote: PriceQuote }) {
  const listed = q.merchandiseCents + q.shippingCents;
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
          <PlatformDot platform={q.listing.platform} size={10} />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">{PLATFORMS[q.listing.platform].name}</div>
            <div className="truncate text-xs text-muted">{q.listing.sellerName}{q.listing.isMall ? ' · Mall' : ''}</div>
          </div>
          <div className="text-right">
            <div className="font-bold tabular">{formatSGD(q.effectiveCents)}</div>
            {listed !== q.effectiveCents && <div className="text-xs text-muted line-through tabular">{formatSGD(listed)}</div>}
          </div>
          <span aria-hidden className="text-muted transition-transform group-open:rotate-90">›</span>
        </summary>
        <div className="px-4 pb-4">
          <Breakdown quote={q} />
          <a href={q.listing.url} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-3">
            {q.listing.source === 'sample' ? 'Find' : 'Buy'} on {PLATFORMS[q.listing.platform].name} ↗
          </a>
        </div>
      </details>
    </li>
  );
}

export function Breakdown({ quote: q }: { quote: PriceQuote }) {
  const discounts = q.applied.filter(a => a.voucher.slot !== 'cashback');
  const cashback = q.applied.filter(a => a.voucher.slot === 'cashback');
  return (
    <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-t border-line pt-3 text-sm tabular">
      <dt className="text-ink-2">Price{q.quantity > 1 ? ` × ${q.quantity}` : ''}</dt>
      <dd className="text-right">{formatSGD(q.merchandiseCents)}</dd>
      <dt className="text-ink-2">Shipping</dt>
      <dd className="text-right">{q.shippingCents ? formatSGD(q.shippingCents) : 'Free'}</dd>
      {discounts.map(a => (
        <Line key={a.voucher.id} label={SLOT_LABEL[a.voucher.slot]} detail={a.voucher.title} cents={a.savingCents}
          claimUrl={a.voucher.needsClaim ? a.voucher.claimUrl : undefined} />
      ))}
      <dt className="font-semibold">You pay</dt>
      <dd className="text-right font-semibold">{formatSGD(q.payNowCents)}</dd>
      {cashback.map(a => (
        <Line key={a.voucher.id} label="Cashback later" detail={a.voucher.title} cents={a.savingCents} />
      ))}
    </dl>
  );
}

function Line({ label, detail, cents, claimUrl }: { label: string; detail: string; cents: number; claimUrl?: string }) {
  return (
    <>
      <dt className="min-w-0">
        <div className="text-ink-2">{label}</div>
        <div className="text-xs text-muted">
          {detail}
          {claimUrl && <> · <a href={claimUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline">claim ↗</a></>}
        </div>
      </dt>
      <dd className="text-right font-semibold text-good">−{formatSGD(cents)}</dd>
    </>
  );
}

function Qty({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center rounded-full border border-line text-sm" aria-label="Quantity">
      <button type="button" aria-label="Fewer" className="h-8 w-8 disabled:opacity-30" disabled={value <= 1} onClick={() => onChange(Math.max(1, value - 1))}>−</button>
      <span className="w-5 text-center font-semibold tabular" aria-live="polite">{value}</span>
      <button type="button" aria-label="More" className="h-8 w-8 disabled:opacity-30" disabled={value >= 10} onClick={() => onChange(Math.min(10, value + 1))}>+</button>
    </div>
  );
}
