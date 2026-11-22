'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { sgDate } from '@/lib/claims';
import { isActive, isReportedDead } from '@/lib/pricing';
import { CARDS, PLATFORMS, PLATFORM_IDS, SLOT_LABEL } from '@/lib/platforms';
import { relativeTime } from '@/lib/time';
import type { PlatformId, Voucher } from '@/lib/types';
import { useClaims, useProfile } from '@/lib/useLocal';
import { describeVoucher, runList, type RunItem } from '@/lib/vouchers';
import { PlatformDot } from './ui';
import { VoucherVotes } from './VoteButtons';

export function VoucherRun({ vouchers, nowIso, startRun }: { vouchers: Voucher[]; nowIso: string; startRun: boolean }) {
  const [profile] = useProfile();
  const [claims, setClaims] = useClaims();
  const [platform, setPlatform] = useState<PlatformId | 'all'>('all');
  const [showAll, setShowAll] = useState(false);
  const [running, setRunning] = useState(startRun);
  const [skipped, setSkipped] = useState<string[]>([]);
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const mine = useMemo(() => runList(vouchers, profile, claims, now), [vouchers, profile, claims, now]);
  const items: RunItem[] = useMemo(() => {
    if (!showAll) return mine;
    const ids = new Set(mine.map(i => i.voucher.id));
    return [...mine, ...vouchers
      .filter(v => !ids.has(v.id) && isActive(v, now) && !isReportedDead(v))
      .map(v => ({ voucher: v, claimed: false }))];
  }, [mine, showAll, vouchers, now]);

  const toClaim = items.filter(i => i.voucher.needsClaim);
  const automatic = items.filter(i => !i.voucher.needsClaim);
  const visible = (list: RunItem[]) => (platform === 'all' ? list : list.filter(i => i.voucher.platform === platform));
  const claimable = mine.filter(i => i.voucher.needsClaim);
  const done = claimable.filter(i => i.claimed).length;
  const queue = claimable.filter(i => !i.claimed && !skipped.includes(i.voucher.id));
  const next = queue[0];
  const hiddenCount = vouchers.filter(v => isActive(v, now) && !isReportedDead(v)).length - mine.length;

  function setClaimed(id: string, on: boolean) {
    const nextClaims = { ...claims };
    if (on) nextClaims[id] = sgDate(new Date());
    else delete nextClaims[id];
    setClaims(nextClaims);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card flex items-center gap-4 p-4">
        <div className="min-w-0 flex-1">
          <div className="text-lg font-bold tabular">{done} / {claimable.length} claimed</div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-good transition-all" style={{ width: `${claimable.length ? (done / claimable.length) * 100 : 100}%` }} />
          </div>
        </div>
        {running
          ? <button type="button" className="btn-ghost" onClick={() => setRunning(false)}>Stop</button>
          : queue.length > 0 && <button type="button" className="btn" onClick={() => setRunning(true)}>Start run</button>}
      </div>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4" role="group" aria-label="Filter by app">
        {(['all', ...PLATFORM_IDS] as const).map(p => (
          <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-2 aria-pressed:border-btn aria-pressed:bg-btn aria-pressed:text-btn-ink">
            {p !== 'all' && <PlatformDot platform={p} size={6} />}
            {p === 'all' ? 'All apps' : PLATFORMS[p].name}
          </button>
        ))}
      </div>

      <section>
        <h2 className="mb-2 text-base font-bold">To claim</h2>
        <ul className={`card divide-y divide-line overflow-hidden ${running ? 'mb-48' : ''}`}>
          {visible(toClaim).map(item => (
            <VoucherRow key={item.voucher.id} item={item} now={now} highlight={running && next?.voucher.id === item.voucher.id}
              eligible={mine.some(m => m.voucher.id === item.voucher.id)} onToggle={on => setClaimed(item.voucher.id, on)} />
          ))}
          {visible(toClaim).length === 0 && <li className="p-4 text-sm text-ink-2">Nothing to claim here right now.</li>}
        </ul>
      </section>

      {visible(automatic).length > 0 && (
        <section>
          <h2 className="text-base font-bold">Applied automatically</h2>
          <p className="mb-2 text-sm text-muted">Card promos and cashback. Nothing to claim; prices already include them.</p>
          <ul className="card divide-y divide-line overflow-hidden">
            {visible(automatic).map(item => (
              <VoucherRow key={item.voucher.id} item={item} now={now} highlight={false}
                eligible={mine.some(m => m.voucher.id === item.voucher.id)} onToggle={() => {}} />
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-2 text-sm text-muted">
        {hiddenCount > 0 && (
          <button type="button" className="self-start underline" onClick={() => setShowAll(s => !s)}>
            {showAll ? 'Hide' : 'Show'} {hiddenCount} offers that need a card or new account you don&apos;t have
          </button>
        )}
        <span>Found one we&apos;re missing? <Link href="/post?tab=voucher" className="font-semibold text-ink underline">Share a voucher</Link></span>
      </div>

      {running && (
        <div className="fixed inset-x-0 bottom-16 z-40 px-3 md:bottom-4" role="dialog" aria-label="Voucher run">
          <div className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-4 shadow-2xl">
            {next ? (
              <>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5"><PlatformDot platform={next.voucher.platform} size={6} />{PLATFORMS[next.voucher.platform].name}</span>
                  <span>{queue.length} left</span>
                </div>
                <div className="mt-1 text-lg font-bold">{describeVoucher(next.voucher).headline}</div>
                <div className="text-sm text-ink-2">{next.voucher.claimSteps}</div>
                <div className="mt-3 grid grid-cols-[2fr_1.4fr_1fr] gap-2">
                  <a href={next.voucher.claimUrl} target="_blank" rel="noopener noreferrer" className="btn px-2!">Open app ↗</a>
                  <button type="button" className="btn-ghost min-h-10!" onClick={() => setClaimed(next.voucher.id, true)}>✓ Got it</button>
                  <button type="button" className="btn-ghost min-h-10!" onClick={() => setSkipped(s => [...s, next.voucher.id])}>Skip</button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="font-bold">All done 🎉 {skipped.length > 0 && <span className="text-sm font-normal text-muted">({skipped.length} skipped)</span>}</div>
                <button type="button" className="btn-ghost" onClick={() => { setRunning(false); setSkipped([]); }}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function VoucherRow({ item, now, eligible, onToggle, highlight }: {
  item: RunItem; now: Date; eligible: boolean; onToggle: (on: boolean) => void; highlight: boolean;
}) {
  const v = item.voucher;
  const { headline, conditions } = describeVoucher(v);
  const card = v.cardId ? CARDS.find(c => c.id === v.cardId)?.name : undefined;
  const facts = [
    ...conditions,
    ...(card ? [card] : []),
    ...(v.resetsDaily ? ['Daily'] : []),
    ...(v.endsAt ? [`ends ${relativeTime(v.endsAt, now)}`] : []),
  ];
  return (
    <li className={`flex gap-3 px-4 py-3 ${highlight ? 'bg-good-bg' : ''}`}>
      {v.needsClaim ? (
        <button type="button" aria-pressed={item.claimed} aria-label={item.claimed ? 'Claimed, tap to undo' : 'Mark as claimed'}
          onClick={() => onToggle(!item.claimed)}
          className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${item.claimed ? 'border-good bg-good text-white' : 'border-line text-transparent hover:border-ink-2'}`}>
          ✓
        </button>
      ) : (
        <span aria-hidden className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs">auto</span>
      )}
      <div className={`min-w-0 flex-1 ${item.claimed ? 'opacity-50' : ''}`}>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <PlatformDot platform={v.platform} size={6} />
          {PLATFORMS[v.platform].name} · {SLOT_LABEL[v.slot]}
          {!eligible && <span className="text-bad">· not for you</span>}
        </div>
        <div className="mt-0.5 font-bold">{headline}</div>
        {facts.length > 0 && <div className="text-xs text-muted">{facts.join(' · ')}</div>}
        <details className="mt-1 text-xs">
          <summary className="cursor-pointer text-ink-2 underline-offset-2 hover:underline">How to get it</summary>
          <p className="mt-1 text-ink-2">{v.claimSteps}</p>
          <div className="mt-2"><VoucherVotes voucherId={v.id} works={v.worksVotes} expired={v.expiredVotes} /></div>
        </details>
      </div>
      <a href={v.claimUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost shrink-0 self-start min-h-8! px-3! text-xs!">Open ↗</a>
    </li>
  );
}
