'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { explainUnused, quoteListing, type UnusedReason } from '@/lib/pricing';
import { formatSGD, parseDollars } from '@/lib/money';
import { PLATFORMS, PLATFORM_IDS, SLOT_LABEL } from '@/lib/platforms';
import type { Listing, PlatformId, StackSlot, Voucher, VoucherKind } from '@/lib/types';
import { useClaims, useProfile } from '@/lib/useLocal';
import { describeVoucher, runList } from '@/lib/vouchers';
import { Breakdown } from './Compare';
import { PlatformDot } from './ui';

interface Row {
  id: string;
  slot: StackSlot;
  kind: VoucherKind;
  value: string;
  min: string;
  cap: string;
  title: string;
  mallOnly: boolean;
  claimUrl?: string;
  needsClaim: boolean;
}

let nextId = 0;
const newRow = (over: Partial<Row> = {}): Row => ({
  id: `row-${++nextId}`, slot: 'platform', kind: 'fixed', value: '', min: '', cap: '', title: '', mallOnly: false, needsClaim: true, ...over,
});

const cents = (s: string) => (s.trim() ? parseDollars(s) : null);

/** Row as typed → a voucher the pricing engine understands, or null while incomplete. */
function toVoucher(r: Row, platform: PlatformId): Voucher | null {
  const min = r.min.trim() ? cents(r.min) : 0;
  const cap = r.cap.trim() ? cents(r.cap) : undefined;
  if (min === null || cap === null) return null;
  let amountCents: number | undefined;
  let percentBps: number | undefined;
  if (r.kind === 'percent') {
    const pct = Number(r.value.replace('%', ''));
    if (!(pct > 0 && pct <= 100)) return null;
    percentBps = Math.round(pct * 100);
  } else {
    const c = cents(r.value);
    if (!c) return null;
    amountCents = c;
  }
  const v: Voucher = {
    id: r.id, platform, slot: r.slot, kind: r.kind, amountCents, percentBps, capCents: cap, minSpendCents: min,
    mallOnly: r.mallOnly, title: '', claimUrl: r.claimUrl ?? PLATFORMS[platform].home, claimSteps: '',
    needsClaim: r.needsClaim, source: 'community', worksVotes: 0, expiredVotes: 0, createdAt: '',
  };
  v.title = r.title || `${SLOT_LABEL[r.slot]} ${describeVoucher(v).headline}`;
  return v;
}

const REASON: Record<UnusedReason['reason'], string> = {
  min_spend: 'minimum spend not reached',
  better_in_slot: 'a better voucher of the same type is used (one per type)',
  not_combinable: 'can’t combine: an earlier voucher drops the total below its minimum',
  not_eligible: 'doesn’t apply to this store',
  no_effect: 'nothing to discount (e.g. shipping is already free)',
};

export function Calculator({ vouchers, nowIso }: { vouchers: Voucher[]; nowIso: string }) {
  const [profile] = useProfile();
  const [claims] = useClaims();
  const [platform, setPlatform] = useState<PlatformId>('shopee');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState(1);
  const [shipping, setShipping] = useState('');
  const [isMall, setIsMall] = useState(false);
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  // Today's known vouchers for this app that this shopper can use (shop vouchers are store-specific, so skipped).
  const known = useMemo(
    () => runList(vouchers, profile, claims, now).map(i => i.voucher).filter(v => v.platform === platform && v.slot !== 'shop'),
    [vouchers, profile, claims, now, platform],
  );

  function addKnown() {
    const have = new Set(rows.map(r => r.title));
    const added = known.filter(v => !have.has(v.title)).map(v => newRow({
      slot: v.slot, kind: v.kind, title: v.title, mallOnly: !!v.mallOnly, claimUrl: v.claimUrl, needsClaim: v.needsClaim,
      value: v.kind === 'percent' ? String((v.percentBps ?? 0) / 100) : formatSGD(v.amountCents ?? 0).replace('S$', ''),
      min: v.minSpendCents ? formatSGD(v.minSpendCents).replace('S$', '') : '',
      cap: v.capCents !== undefined ? formatSGD(v.capCents).replace('S$', '') : '',
    }));
    setRows(rs => [...rs.filter(r => r.value.trim()), ...added]);
  }

  const update = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));

  const priceCents = cents(price);
  const shippingCents = shipping.trim() ? cents(shipping) : 0;
  const result = useMemo(() => {
    if (!priceCents || shippingCents === null) return null;
    const listing: Listing = {
      id: 'calc', productId: 'calc', platform, sellerId: 'calc-shop', sellerName: 'This shop', isMall,
      priceCents, shippingCents, url: PLATFORMS[platform].home, source: 'community', updatedAt: nowIso,
    };
    const vs = rows.map(r => toVoucher(r, platform)).filter((v): v is Voucher => !!v);
    const opts = { now, quantity: qty };
    const everyone = { cards: [], newUserOn: [] };
    const quote = quoteListing(listing, vs, everyone, opts);
    return { quote, unused: explainUnused(listing, vs, everyone, opts, quote) };
  }, [priceCents, shippingCents, platform, isMall, rows, qty, now, nowIso]);

  const nearMiss = result?.unused
    .filter(u => u.reason === 'min_spend' && u.shortCents)
    .sort((a, b) => a.shortCents! - b.shortCents!)[0];

  const shareHref = result
    ? `/post?tab=report&paid=${(result.quote.payNowCents / 100).toFixed(2)}&listed=${((result.quote.merchandiseCents + result.quote.shippingCents) / 100).toFixed(2)}&how=${encodeURIComponent(result.quote.applied.map(a => a.voucher.title).join(' + ') || 'No vouchers')}`
    : '';

  return (
    <div className="flex flex-col gap-5">
      <section className="card flex flex-col gap-3 p-4">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Which app">
          {PLATFORM_IDS.map(p => (
            <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-medium text-ink-2 aria-pressed:border-btn aria-pressed:bg-btn aria-pressed:text-btn-ink">
              <PlatformDot platform={p} size={6} />{PLATFORMS[p].name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <div>
            <label className="label" htmlFor="c-price">Item price (S$)</label>
            <input id="c-price" className="field" inputMode="decimal" placeholder="89.90" value={price} onChange={e => setPrice(e.target.value)} />
          </div>
          <div>
            <span className="label">Qty</span>
            <div className="flex h-11 items-center rounded-xl border border-line">
              <button type="button" aria-label="Fewer" className="h-full w-9 disabled:opacity-30" disabled={qty <= 1} onClick={() => setQty(q => q - 1)}>−</button>
              <span className="w-5 text-center font-semibold tabular">{qty}</span>
              <button type="button" aria-label="More" className="h-full w-9 disabled:opacity-30" disabled={qty >= 20} onClick={() => setQty(q => q + 1)}>+</button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="c-ship">Shipping (S$)</label>
            <input id="c-ship" className="field" inputMode="decimal" placeholder="0" value={shipping} onChange={e => setShipping(e.target.value)} />
          </div>
          <label className="flex items-end gap-2 pb-3 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={isMall} onChange={e => setIsMall(e.target.checked)} /> Mall store
          </label>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-base font-bold">Vouchers you see</h2>
          {known.length > 0 && (
            <button type="button" className="text-sm font-semibold underline" onClick={addKnown}>
              + Add today&apos;s {PLATFORMS[platform].name} vouchers ({known.length})
            </button>
          )}
        </div>
        <ul className="card divide-y divide-line">
          {rows.map(r => (
            <li key={r.id} className="flex flex-col gap-2 p-3">
              <div className="flex items-center gap-2">
                <select aria-label="Voucher type" className="field min-h-9! py-1! text-sm! flex-1" value={r.slot} onChange={e => update(r.id, { slot: e.target.value as StackSlot })}>
                  {(Object.keys(SLOT_LABEL) as StackSlot[]).map(s => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
                </select>
                <div className="flex overflow-hidden rounded-lg border border-line text-sm" role="group" aria-label="Discount type">
                  {(['fixed', 'percent'] as const).map(k => (
                    <button key={k} type="button" aria-pressed={r.kind === k} onClick={() => update(r.id, { kind: k })}
                      className="h-9 w-10 font-semibold text-ink-2 aria-pressed:bg-btn aria-pressed:text-btn-ink">{k === 'fixed' ? 'S$' : '%'}</button>
                  ))}
                </div>
                <button type="button" aria-label="Remove voucher" className="h-9 w-9 shrink-0 rounded-lg text-muted hover:bg-surface-2" onClick={() => setRows(rs => rs.filter(x => x.id !== r.id))}>✕</button>
              </div>
              {r.title && <div className="text-xs text-muted">{r.title}{r.mallOnly ? ' · Mall only' : ''}</div>}
              <div className={`grid gap-2 ${r.kind === 'percent' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <input aria-label={r.kind === 'percent' ? 'Percent off' : 'Amount off (S$)'} className="field min-h-10! text-sm!" inputMode="decimal"
                  placeholder={r.kind === 'percent' ? '% off' : 'S$ off'} value={r.value} onChange={e => update(r.id, { value: e.target.value })} />
                <input aria-label="Minimum spend (S$)" className="field min-h-10! text-sm!" inputMode="decimal" placeholder="Min. spend"
                  value={r.min} onChange={e => update(r.id, { min: e.target.value })} />
                {r.kind === 'percent' && (
                  <input aria-label="Capped at (S$)" className="field min-h-10! text-sm!" inputMode="decimal" placeholder="Cap S$"
                    value={r.cap} onChange={e => update(r.id, { cap: e.target.value })} />
                )}
              </div>
            </li>
          ))}
          <li>
            <button type="button" className="w-full px-4 py-3 text-left text-sm font-semibold hover:bg-surface-2" onClick={() => setRows(rs => [...rs, newRow()])}>
              + Add a voucher
            </button>
          </li>
        </ul>
      </section>

      {result ? (
        <section className="card p-5" aria-live="polite">
          <div className="text-xs font-semibold uppercase tracking-wide text-good">Best you can pay</div>
          <div className="mt-1 text-4xl font-bold tracking-tight tabular">{formatSGD(result.quote.payNowCents)}</div>
          {result.quote.cashbackCents > 0 && (
            <div className="text-sm text-ink-2">{formatSGD(result.quote.effectiveCents)} after {formatSGD(result.quote.cashbackCents)} cashback</div>
          )}
          {nearMiss && (
            <div className="mt-3 rounded-xl bg-warn-bg px-3 py-2 text-sm">
              Spend <strong className="tabular">{formatSGD(nearMiss.shortCents!)}</strong> more to unlock <strong>{nearMiss.voucher.title}</strong>
              {' '}(only worth it if you need the extra item).
            </div>
          )}
          <Breakdown quote={result.quote} />
          {result.unused.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <div className="text-sm font-semibold">Not used</div>
              <ul className="mt-1 flex flex-col gap-1 text-sm text-ink-2">
                {result.unused.map(u => (
                  <li key={u.voucher.id}>
                    <span className="text-ink">{u.voucher.title}</span>:{' '}
                    {u.reason === 'not_eligible' && u.voucher.mallOnly && !isMall ? 'Mall stores only (tick “Mall store” if it is one)' : REASON[u.reason]}
                    {u.shortCents ? ` (S$${(u.shortCents / 100).toFixed(2)} short)` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={shareHref} className="btn">Bought it? Share as a deal</Link>
          </div>
        </section>
      ) : (
        <p className="card p-4 text-sm text-ink-2">Enter the item price to see the cheapest way to stack your vouchers.</p>
      )}
    </div>
  );
}
