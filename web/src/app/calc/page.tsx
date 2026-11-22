import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { Calculator } from '@/components/Calculator';

export const metadata: Metadata = {
  title: 'Voucher calculator',
  description: 'Type in a price and the vouchers you see. WhereBuy finds the cheapest way to stack them.',
};

export default function CalcPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Voucher calculator</h1>
        <p className="mt-1 text-sm text-ink-2">Type the price and the vouchers you see in the app. We find the cheapest stack.</p>
      </div>
      <Suspense fallback={<div className="card h-64 animate-pulse" aria-busy="true" />}>
        <CalcData />
      </Suspense>
    </div>
  );
}

async function CalcData() {
  await connection();
  return <Calculator vouchers={getRepo().allVouchers()} nowIso={new Date().toISOString()} />;
}
