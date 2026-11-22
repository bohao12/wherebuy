'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import type { Voucher } from '@/lib/types';
import { useClaims, useProfile } from '@/lib/useLocal';
import { runList } from '@/lib/vouchers';

/** Compact "today's vouchers" strip for the home page. */
export function VoucherRunCard({ vouchers, nowIso }: { vouchers: Voucher[]; nowIso: string }) {
  const [profile] = useProfile();
  const [claims] = useClaims();
  const items = useMemo(
    () => runList(vouchers, profile, claims, new Date(nowIso)).filter(i => i.voucher.needsClaim),
    [vouchers, profile, claims, nowIso],
  );
  const done = items.filter(i => i.claimed).length;
  const left = items.length - done;
  const pct = items.length ? (done / items.length) * 100 : 100;

  return (
    <Link href="/vouchers?run=1" className="card flex items-center gap-4 p-4 hover:bg-surface-2">
      <div aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-good-bg text-xl">🎟️</div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{left ? `${left} vouchers to claim today` : 'All vouchers claimed today'}</div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full rounded-full bg-good" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 text-xs text-muted">{done} of {items.length} claimed · all apps in one list</div>
      </div>
      <span className="btn shrink-0 min-h-9! px-4!">{left ? 'Start' : 'View'}</span>
    </Link>
  );
}
