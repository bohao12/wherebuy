import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { VoucherMap } from '@/components/VoucherMap';
import { VoucherRun } from '@/components/VoucherRun';
import { Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Voucher map' };

const THANKS: Record<string, string> = {
  voucher: 'Thanks! Your voucher is shared. Others can mark whether it works.',
  spot: 'Thanks! The place is on the map. Others can confirm or fix the path.',
};

export default function VouchersPage({ searchParams }: PageProps<'/vouchers'>) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Voucher map</h1>
        <p className="mt-1 text-sm text-ink-2">Every place in each app where vouchers hide. Open it, grab what&apos;s there, tick.</p>
      </div>
      <Suspense fallback={<div className="card h-40 animate-pulse" aria-busy="true" />}>
        <MapData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MapData({ searchParams }: { searchParams: PageProps<'/vouchers'>['searchParams'] }) {
  const sp = await searchParams;
  await connection();
  const now = new Date();
  const repo = getRepo();
  const since = new Date(now.getTime() - 24 * 3600_000);
  const thanks = typeof sp.thanks === 'string' ? THANKS[sp.thanks] : undefined;
  return (
    <>
      {thanks && <Notice tone="good">{thanks}</Notice>}
      <VoucherMap spots={repo.allSpots()} finds={repo.findsSince(since)} nowIso={now.toISOString()} />
      <details className="mt-2" open={sp.run === '1' || sp.thanks === 'voucher'}>
        <summary className="cursor-pointer text-base font-bold">Specific vouchers people shared</summary>
        <p className="mb-3 mt-1 text-sm text-muted">These feed the price comparisons and calculator.</p>
        <VoucherRun vouchers={repo.allVouchers()} nowIso={now.toISOString()} startRun={sp.run === '1'} />
      </details>
    </>
  );
}
