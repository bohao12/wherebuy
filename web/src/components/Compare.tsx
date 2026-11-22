'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { compareListings } from '@/lib/pricing';
import { formatSGD } from '@/lib/money';
import { CARDS, PLATFORMS, SLOT_LABEL } from '@/lib/platforms';
import type { Listing, PriceQuote, Voucher } from '@/lib/types';
import { useProfile } from '@/lib/useLocal';
import { PlatformBadge, SourceTag } from './ui';

interface Props {
  listings: Listing[];
  vouchers: Voucher[];
  nowIso: string;
}

export function Compare({ listings, vouchers, nowIso }: Props) {
  const [profile, , hydrated] = useProfile();
  const [quantity, setQuantity] = useState(1);
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const quotes = useMemo(
    () => compareListings(listings, vouchers, profile, { now, quantity }),
    [listings, vouchers, profile, now, quantity],
  );

  // Would a card the shopper hasn't told us about make the best price lower?
  const cardHint = useMemo(() => {
    const allCards = { ...profile, cards: CARDS.map(c => c.id) };
    const best = compareListings(listings, vouchers, allCards, { now, quantity })[0];
    if (!best || !quotes[0] || best.effectiveCents >= quotes[0].effectiveCents) return null;
    const missing = best.applied.map(a => a.voucher.cardId).filter((c): c is string => !!c && !profile.cards.includes(c));
    const names = missing.map(id => CARDS.find(c => c.id === id)?.name ?? id);
    return { names, cents: best.effectiveCents, platform: best.listing.platform };
  }, [listings, vouchers, profile, now, quantity, quotes]);

  if (!listings.length) {
    return <div className="card p-4 text-sm text-ink-2">No store prices yet. Add one with a product link.</div>;
  }

  const using = [
    ...profile.cards.map(id => CARDS.find(c => c.id === id)?.name ?? id),
    ...profile.newUserOn.map(p => `new on ${PLATFORMS[p].name}`),
  ];

  return (
    <section aria-labelledby="compare-h" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="compare-h" className="text-lg font-bold">Your price at each store</h2>
          <p className="text-xs text-muted">
            After the best voucher stack you can claim today
            {hydrated && using.length ? <> · using {using.join(', ')}</> : <> · <Link href="/me" className="underline">add your cards</Link> for card promos</>}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-ink-2">Qty</span>
          <div className="flex items-center rounded-full border border-line bg-surface">
            <button type="button" aria-label="Fewer" className="h-9 w-9 text-lg disabled:opacity-40" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}>−</button>
            <span className="w-6 text-center font-semibold tabular" aria-live="polite">{quantity}</span>
            <button type="button" aria-label="More" className="h-9 w-9 text-lg disabled:opacity-40" disabled={quantity >= 10} onClick={() => setQuantity(q => Math.min(10, q + 1))}>+</button>
          </div>
        </div>
      </div>

      {cardHint && (
        <div className="rounded-xl bg-good-bg px-4 py-3 text-sm">
          Have a <strong>{cardHint.names.join(' or ')}</strong>? You could pay <strong className="tabular">{formatSGD(cardHint.cents)}</strong> on{' '}
          {PLATFORMS[cardHint.platform].name}. <Link href="/me" className="font-semibold underline">Add it in Me</Link>
        </div>
      )}

      <ol className="flex flex-col gap-2">
        {quotes.map((q, i) => <QuoteRow key={q.listing.id} quote={q} rank={i + 1} best={i === 0} />)}
      </ol>
    </section>
  );
}

function QuoteRow({ quote: q, rank, best }: { quote: PriceQuote; rank: number; best: boolean }) {
  const listed = q.merchandiseCents + q.shippingCents;
  const saved = listed - q.effectiveCents;
  const toClaim = q.applied.filter(a => a.voucher.needsClaim);
  const platform = PLATFORMS[q.listing.platform];

  return (
    <li className={`card overflow-hidden ${best ? 'border-good! border-2!' : ''}`}>
      <details className="group" open={best}>
        <summary className="flex cursor-pointer list-none items-start gap-3 p-3 [&::-webkit-details-marker]:hidden">
          <span className="mt-0.5 w-5 shrink-0 text-center text-sm font-bold text-muted tabular">{rank}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <PlatformBadge platform={q.listing.platform} />
              {q.listing.isMall && <span className="chip">Mall</span>}
              <SourceTag source={q.listing.source} />
              {best && (
                <span className="chip bg-good-bg! text-good! font-semibold!">
                  <svg aria-hidden viewBox="0 0 16 16" width="12" height="12"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                  Cheapest for you
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-xs text-muted">{q.listing.sellerName}</div>
            <div className="mt-1 text-xs text-ink-2">
              Listed {formatSGD(listed)}
              {q.applied.length > 0 && <> · {q.applied.length} voucher{q.applied.length === 1 ? '' : 's'}</>}
              {toClaim.length > 0 && <> · {toClaim.length} to claim</>}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-xl font-bold tabular">{formatSGD(q.effectiveCents)}</div>
            {saved > 0 && <div className="text-xs font-semibold text-good tabular">−{formatSGD(saved)}</div>}
            <div className="mt-0.5 text-[11px] text-muted group-open:hidden">Details ▾</div>
          </div>
        </summary>

        <div className="border-t border-line bg-surface-2/50 px-3 pb-3 pt-2 text-sm">
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 tabular">
            <dt className="text-ink-2">Item{q.quantity > 1 ? ` × ${q.quantity}` : ''}</dt>
            <dd className="text-right">{formatSGD(q.merchandiseCents)}</dd>
            <dt className="text-ink-2">Shipping</dt>
            <dd className="text-right">{q.shippingCents ? formatSGD(q.shippingCents) : 'Free'}</dd>
            {q.applied.filter(a => a.voucher.slot !== 'cashback').map(a => (
              <AppliedLine key={a.voucher.id} title={`${SLOT_LABEL[a.voucher.slot]}: ${a.voucher.title}`} cents={a.savingCents} claimUrl={a.voucher.needsClaim ? a.voucher.claimUrl : undefined} platform={platform.name} />
            ))}
            <dt className="border-t border-line pt-1.5 font-semibold">You pay</dt>
            <dd className="border-t border-line pt-1.5 text-right font-semibold">{formatSGD(q.payNowCents)}</dd>
            {q.applied.filter(a => a.voucher.slot === 'cashback').map(a => (
              <AppliedLine key={a.voucher.id} title={`${a.voucher.title}, credited later`} cents={a.savingCents} />
            ))}
            {q.cashbackCents > 0 && (
              <>
                <dt className="font-semibold">Effective cost</dt>
                <dd className="text-right font-semibold">{formatSGD(q.effectiveCents)}</dd>
              </>
            )}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={q.listing.url} target="_blank" rel="noopener noreferrer" className="btn">
              {q.listing.source === 'sample' ? `Find it on ${platform.name}` : `Buy on ${platform.name}`} ↗
            </a>
            {toClaim.length > 0 && <Link href="/vouchers?run=1" className="btn-ghost">Claim vouchers first</Link>}
          </div>
          {q.listing.source === 'sample' && (
            <p className="mt-2 text-xs text-muted">Sample listing: the button opens a {platform.name} search for this item.</p>
          )}
        </div>
      </details>
    </li>
  );
}

function AppliedLine({ title, cents, claimUrl, platform }: { title: string; cents: number; claimUrl?: string; platform?: string }) {
  return (
    <>
      <dt className="min-w-0 text-ink-2">
        <span className="break-words">{title}</span>
        {claimUrl && (
          <a href={claimUrl} target="_blank" rel="noopener noreferrer" className="ml-1.5 whitespace-nowrap text-xs font-semibold underline">
            claim in {platform} ↗
          </a>
        )}
      </dt>
      <dd className="text-right font-semibold text-good">−{formatSGD(cents)}</dd>
    </>
  );
}
