import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { summarize } from '@/lib/summaries';
import { SearchBox } from '@/components/SearchBox';
import { ProductRow } from '@/components/ProductCard';
import { DealCard } from '@/components/DealCard';
import { VoucherRunCard } from '@/components/VoucherRunCard';
import { SectionTitle } from '@/components/ui';

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      <section className="pt-2 md:pt-8">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight md:text-4xl">Find the real lowest price</h1>
        <p className="mt-1.5 text-ink-2">After vouchers, card promos and cashback.</p>
        <div className="mt-4 max-w-2xl">
          <SearchBox />
        </div>
        <p className="mt-3 text-sm text-ink-2">
          Shopping now? <Link href="/calc" className="font-semibold text-ink underline">Calculate your best voucher stack</Link>
        </p>
      </section>

      <Suspense fallback={<HomeSkeleton />}>
        <HomeData />
      </Suspense>
    </div>
  );
}

async function HomeData() {
  await connection();
  const now = new Date();
  const repo = getRepo();
  const vouchers = repo.allVouchers();
  const summaries = summarize(repo, repo.searchProducts(''), vouchers, now);
  const reports = repo.recentReports(5);

  return (
    <>
      <VoucherRunCard vouchers={vouchers} nowIso={now.toISOString()} />

      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <section className="min-w-0">
          <SectionTitle action={<Link href="/post" className="font-semibold underline">+ Post a deal</Link>}>Deals people found</SectionTitle>
          <div className="card divide-y divide-line">
            {reports.map(r => <DealCard key={r.id} report={r} now={now} />)}
          </div>
        </section>

        <section className="min-w-0">
          <SectionTitle action={<Link href="/search" className="text-muted underline">All</Link>}>Popular comparisons</SectionTitle>
          <div className="card divide-y divide-line overflow-hidden">
            {summaries.slice(0, 6).map(s => <ProductRow key={s.product.id} summary={s} />)}
          </div>
        </section>
      </div>

      <p className="text-xs text-muted">
        Items tagged “Sample data” are examples, not live prices. <Link href="/about" className="underline">How WhereBuy works</Link>
      </p>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      <div className="card h-16 animate-pulse" />
      <div className="card h-64 animate-pulse" />
    </div>
  );
}
