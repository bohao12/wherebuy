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
import { PlatformBadge, SourceTag } from './ui';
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
    const mineIds = new Set(mine.map(i => i.voucher.id));
    const others = vouchers
      .filter(v => !mineIds.has(v.id) && isActive(v, now) && !isReportedDead(v))
      .map(v => ({ voucher: v, claimed: false }));
    return [...mine, ...others];
  }, [mine, showAll, vouchers, now]);

  const visible = platform === 'all' ? items : items.filter(i => i.voucher.platform === platform);
  const claimable = mine.filter(i => i.voucher.needsClaim);
  const done = claimable.filter(i => i.claimed).length;
  const queue = claimable.filter(i => !i.claimed && !skipped.includes(i.voucher.id));
  const next = queue[0];

  function setClaimed(id: string, on: boolean) {
    const nextClaims = { ...claims };
    if (on) nextClaims[id] = sgDate(new Date());
    else delete nextClaims[id];
    setClaims(nextClaims);
  }

  const hiddenCount = vouchers.filter(v => isActive(v, now) && !isReportedDead(v)).length - mine.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-lg font-bold">{done} of {claimable.length} claimed today</div>
            <div className="text-xs text-muted">Ticks are saved on this device. Daily vouchers reset at midnight.</div>
          </div>
          {queue.length > 0 && !running && <button type="button" className="btn" onClick={() => setRunning(true)}>Start the run</button>}
          {running && <button type="button" className="btn-ghost" onClick={() => setRunning(false)}>Stop</button>}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-good transition-all" style={{ width: `${claimable.length ? (done / claimable.length) * 100 : 100}%` }} />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by platform">
        {(['all', ...PLATFORM_IDS] as const).map(p => {
          const count = p === 'all' ? items.length : items.filter(i => i.voucher.platform === p).length;
          return (
            <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)}
              className="btn-ghost shrink-0 aria-pressed:bg-btn! aria-pressed:text-btn-ink! aria-pressed:border-btn!">
              {p === 'all' ? 'All' : PLATFORMS[p].name} <span className="opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <label className="flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="h-4 w-4" />
          Also show {hiddenCount} offer{hiddenCount === 1 ? '' : 's'} for cards or new users that don&apos;t match <Link href="/me" className="underline">your profile</Link>
        </label>
      )}

      <ul className={`flex flex-col gap-2 ${running ? 'pb-48' : ''}`}>
        {visible.map(item => (
          <VoucherCard key={item.voucher.id} item={item} now={now} eligible={mine.some(m => m.voucher.id === item.voucher.id)} onToggle={on => setClaimed(item.voucher.id, on)} highlight={running && next?.voucher.id === item.voucher.id} />
        ))}
        {visible.length === 0 && <li className="card p-4 text-sm text-ink-2">No vouchers here right now.</li>}
      </ul>

      <p className="text-sm text-ink-2">
        Found one we&apos;re missing? <Link href="/post?tab=voucher" className="font-semibold underline">Share a voucher</Link>
      </p>

      {running && (
        <div className="fixed inset-x-0 bottom-16 z-40 px-3 md:bottom-4" role="dialog" aria-label="Voucher run">
          <div className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-4 shadow-2xl">
            {next ? (
              <>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Next · {queue.length} left</span>
                  <PlatformBadge platform={next.voucher.platform} size="sm" />
                </div>
                <div className="mt-1 font-bold">{describeVoucher(next.voucher).headline} · {next.voucher.title}</div>
                <div className="mt-0.5 text-xs text-ink-2">{next.voucher.claimSteps}</div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <a href={next.voucher.claimUrl} target="_blank" rel="noopener noreferrer" className="btn px-2!">Open ↗</a>
                  <button type="button" className="btn-ghost min-h-10!" onClick={() => setClaimed(next.voucher.id, true)}>✓ Claimed</button>
                  <button type="button" className="btn-ghost min-h-10!" onClick={() => setSkipped(s => [...s, next.voucher.id])}>Skip</button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="font-bold">Run finished 🎉 {skipped.length > 0 && <span className="text-sm font-normal text-muted">({skipped.length} skipped)</span>}</div>
                <button type="button" className="btn-ghost" onClick={() => { setRunning(false); setSkipped([]); }}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function VoucherCard({ item, now, eligible, onToggle, highlight }: {
  item: RunItem; now: Date; eligible: boolean; onToggle: (on: boolean) => void; highlight: boolean;
}) {
  const v = item.voucher;
  const { headline, conditions } = describeVoucher(v);
  const card = v.cardId ? CARDS.find(c => c.id === v.cardId)?.name : undefined;
  return (
    <li className={`card p-3 transition-shadow ${highlight ? 'ring-2 ring-ink' : ''} ${item.claimed ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <PlatformBadge platform={v.platform} size="sm" />
            <span className="chip">{SLOT_LABEL[v.slot]}</span>
            {v.resetsDaily && <span className="chip">Daily</span>}
            <SourceTag source={v.source} />
          </div>
          <div className="mt-1.5 text-lg font-bold leading-tight">{headline}</div>
          <div className="text-sm text-ink-2">{v.title}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {conditions.map(c => <span key={c} className="chip">{c}</span>)}
            {card && <span className="chip">{card}</span>}
            {v.endsAt && <span className="chip">Ends {relativeTime(v.endsAt, now)}</span>}
            {!eligible && <span className="chip bg-warn-bg!">Doesn&apos;t match your profile</span>}
          </div>
          <p className="mt-1.5 text-xs text-muted">{v.claimSteps}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <VoucherVotes voucherId={v.id} works={v.worksVotes} expired={v.expiredVotes} />
        <div className="flex gap-2">
          <a href={v.claimUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">Open {PLATFORMS[v.platform].name} ↗</a>
          {v.needsClaim ? (
            <button type="button" aria-pressed={item.claimed} onClick={() => onToggle(!item.claimed)}
              className={item.claimed ? 'btn-ghost text-good!' : 'btn min-h-9!'}>
              {item.claimed ? '✓ Claimed' : 'Mark claimed'}
            </button>
          ) : (
            <span className="chip self-center">Applies at checkout</span>
          )}
        </div>
      </div>
    </li>
  );
}
