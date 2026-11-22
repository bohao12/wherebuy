import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { VoucherRun } from '@/components/VoucherRun';
import { Notice } from '@/components/ui';

export const metadata: Metadata = { title: 'Voucher run' };

export default function VouchersPage({ searchParams }: PageProps<'/vouchers'>) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Today&apos;s vouchers</h1>
        <p className="mt-1 text-sm text-ink-2">Open the app, claim, tick. Every app in one list.</p>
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
