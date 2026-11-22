import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { VoucherRun } from '@/components/VoucherRun';
import { Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Voucher run' };

export default function VouchersPage({ searchParams }: PageProps<'/vouchers'>) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Voucher run</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">
          Every voucher worth claiming today, from all five apps, in one list. Tap <strong>Open</strong> to jump into the
          app, claim it there, then tick it off. Card promos and cashback apply at checkout, so there&apos;s nothing to claim.
        </p>
      </div>
      <Suspense fallback={<div className="card h-40 animate-pulse" aria-busy="true" />}>
        <RunData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RunData({ searchParams }: { searchParams: PageProps<'/vouchers'>['searchParams'] }) {
  const sp = await searchParams;
  await connection();
  const vouchers = getRepo().allVouchers();
  return (
    <>
      {sp.thanks === 'voucher' && <Notice tone="good">Thanks! Your voucher is shared. Others can mark whether it works.</Notice>}
      <VoucherRun vouchers={vouchers} nowIso={new Date().toISOString()} startRun={sp.run === '1'} />
    </>
  );
}
