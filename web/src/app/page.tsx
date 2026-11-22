import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { summarize } from '@/lib/summaries';
import { formatSGD } from '@/lib/money';
import { relativeTime } from '@/lib/time';
import { SearchBox } from '@/components/SearchBox';
import { ProductCard } from '@/components/ProductCard';
import { VoucherRunCard } from '@/components/VoucherRunCard';
import { PlatformBadge, SampleDataNotice, SourceTag } from '@/components/ui';

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      <section className="pt-2 md:pt-6">
        <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-4xl">
          The lowest price you can <span className="underline decoration-good decoration-4 underline-offset-4">actually pay</span>.
        </h1>
        <p className="mt-2 max-w-xl text-ink-2">
          Shopee, Lazada, Amazon.sg, Taobao and Qoo10 compared after vouchers, card promos and cashback, with every
          voucher in one checklist.
        </p>
        <div className="mt-4 max-w-2xl">
          <SearchBox />
        </div>
        <p className="mt-3 text-sm text-ink-2">
          Just got a great deal?{' '}
          <Link href="/post" className="font-semibold text-ink underline">Post your lowest price</Link>
          . Paste the link and what you paid.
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
  const reports = repo.recentReports(6);

  return (
    <>
      <VoucherRunCard vouchers={vouchers} nowIso={now.toISOString()} />

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Popular comparisons</h2>
          <span className="text-xs text-muted">Best price anyone can get · tap for yours</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summaries.map(s => <ProductCard key={s.product.id} summary={s} />)}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-bold">What people actually paid</h2>
          <Link href="/post" className="text-sm font-semibold underline">+ Post yours</Link>
        </div>
        <ul className="card divide-y divide-line">
          {reports.map(r => (
            <li key={r.id}>
              <Link href={`/p/${encodeURIComponent(r.productId)}#reports`} className="flex gap-3 p-3 hover:bg-surface-2">
                <span aria-hidden className="text-2xl">{r.imageEmoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-bold tabular">{formatSGD(r.paidCents)}</span>
                    {r.listedCents && r.listedCents > r.paidCents && (
                      <span className="text-xs text-muted line-through tabular">{formatSGD(r.listedCents)}</span>
                    )}
                    <PlatformBadge platform={r.platform} size="sm" />
                  </div>
                  <div className="truncate text-sm">{r.productName}</div>
                  <div className="truncate text-xs text-muted">{r.howNote}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">
                  <span>{relativeTime(r.createdAt, now)}</span>
                  <SourceTag source={r.source} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <HowItWorks />
      <SampleDataNotice />
    </>
  );
}

function HowItWorks() {
  const steps = [
    ['Search or paste a link', 'Find an item, or paste a product link from any of the five platforms.'],
    ['See your real price', 'Each store is priced after the best stack of vouchers, your cards and cashback.'],
    ['Claim, then buy', 'Tap through the voucher checklist. Each tap opens the platform app, where you claim it yourself.'],
    ['Share what you paid', 'Post your final price so the next person knows what is possible.'],
  ];
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">How it works</h2>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(([title, body], i) => (
          <li key={title} className="card p-4">
            <div className="text-xs font-bold text-muted">STEP {i + 1}</div>
            <div className="mt-1 font-semibold">{title}</div>
            <p className="mt-1 text-sm text-ink-2">{body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-muted">
        No bots, no password sharing. <Link href="/about" className="underline">Why we built it this way</Link>
      </p>
    </section>
  );
}

function HomeSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className="card h-24 animate-pulse" />)}
    </div>
  );
}
