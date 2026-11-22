'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { PLATFORMS } from '@/lib/platforms';
import type { Voucher } from '@/lib/types';
import { useClaims, useProfile } from '@/lib/useLocal';
import { runList } from '@/lib/vouchers';

export function VoucherRunCard({ vouchers, nowIso }: { vouchers: Voucher[]; nowIso: string }) {
  const [profile] = useProfile();
  const [claims] = useClaims();
  const items = useMemo(
    () => runList(vouchers, profile, claims, new Date(nowIso)).filter(i => i.voucher.needsClaim),
    [vouchers, profile, claims, nowIso],
  );
  const left = items.filter(i => !i.claimed);
  const apps = new Set(left.map(i => i.voucher.platform));
  const done = items.length - left.length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 100;

  return (
    <section className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex-1">
        <div className="text-xs font-bold uppercase tracking-wide text-muted">Today&apos;s voucher run</div>
        <div className="mt-1 text-lg font-bold">
          {left.length
            ? `${left.length} voucher${left.length === 1 ? '' : 's'} to claim across ${apps.size} app${apps.size === 1 ? '' : 's'}`
            : 'All claimed for today 🎉'}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">
          {[...apps].map(p => (
            <span key={p} className="inline-flex items-center gap-1">
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: PLATFORMS[p].color }} />
              {PLATFORMS[p].name} · {left.filter(i => i.voucher.platform === p).length}
            </span>
          ))}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Vouchers claimed today">
          <div className="h-full rounded-full bg-good transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 text-xs text-muted">{done} of {items.length} claimed</div>
      </div>
      <Link href="/vouchers?run=1" className="btn">{left.length ? 'Start the run' : 'See vouchers'}</Link>
    </section>
  );
}
