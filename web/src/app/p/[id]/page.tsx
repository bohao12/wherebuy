import Link from 'next/link';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { getRepo } from '@/lib/server';
import { formatSGD } from '@/lib/money';
import { relativeTime } from '@/lib/time';
import { PLATFORM_IDS } from '@/lib/platforms';
import { Compare } from '@/components/Compare';
import { PriceChart, type ChartSeries } from '@/components/PriceChart';
import { ReportForm } from '@/components/ReportForm';
import { HelpfulButton } from '@/components/VoteButtons';
import { Notice, PlatformBadge, SampleDataNotice, SourceTag } from '@/components/ui';
import { PLATFORMS } from '@/lib/platforms';
import type { PlatformId } from '@/lib/types';

const CHART_ORDER: PlatformId[] = ['lazada', 'shopee', 'taobao', 'amazon', 'qoo10'];

const THANKS: Record<string, string> = {
  report: 'Thanks! Your price is posted below.',
  listing: 'Thanks! The store price is added and included in the comparison.',
};

export async function generateMetadata({ params }: PageProps<'/p/[id]'>): Promise<Metadata> {
  const { id } = await params;
  await connection();
  const product = getRepo().getProduct(decodeURIComponent(id));
  if (!product) return { title: 'Not found' };
  return {
    title: `${product.name}: lowest price after vouchers`,
    description: `Compare ${product.name} across Singapore shopping apps by the final price after vouchers, card promos and cashback.`,
  };
}

export default function ProductPage(props: PageProps<'/p/[id]'>) {
  return (
    <Suspense fallback={<div className="flex flex-col gap-3" aria-busy="true"><div className="card h-20 animate-pulse" /><div className="card h-64 animate-pulse" /></div>}>
      <ProductView {...props} />
    </Suspense>
  );
}

async function ProductView({ params, searchParams }: PageProps<'/p/[id]'>) {
  const { id } = await params;
  const thanks = (await searchParams).thanks;
  await connection();
  const now = new Date();
  const repo = getRepo();
  const product = repo.getProduct(decodeURIComponent(id));
  if (!product) notFound();

  const listings = repo.listingsFor(product.id);
  const platforms = [...new Set(listings.map(l => l.platform))];
  const vouchers = repo.allVouchers().filter(v => platforms.includes(v.platform));
  const reports = repo.reportsFor(product.id);
  const points = repo.pricePointsFor(product.id);

  const dupes = new Set(platforms.filter(p => listings.filter(l => l.platform === p).length > 1));
  const series: ChartSeries[] = listings.map(l => ({
    key: l.id,
    platform: l.platform,
    label: dupes.has(l.platform) ? `${PLATFORMS[l.platform].name} · ${l.sellerName}` : PLATFORMS[l.platform].name,
    points: points.filter(p => p.listingId === l.id).map(p => ({ t: Date.parse(p.observedAt), cents: p.priceCents })),
  })).filter(s => s.points.length > 0)
    // Fixed legend order that matches the colour order (lazada, shopee, taobao, amazon, qoo10).
    .sort((a, b) => CHART_ORDER.indexOf(a.platform) - CHART_ORDER.indexOf(b.platform));
  const chartReports = reports.map(r => ({ platform: r.platform, t: Date.parse(r.createdAt), cents: r.paidCents }));
  const usesSample = listings.some(l => l.source === 'sample');

  return (
    <div className="flex flex-col gap-6">
      {typeof thanks === 'string' && THANKS[thanks] && <Notice tone="good">{THANKS[thanks]}</Notice>}

      <header className="flex items-center gap-4">
        <div aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-surface text-4xl ring-1 ring-line">{product.imageEmoji}</div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight md:text-2xl">{product.name}</h1>
          <p className="text-sm text-muted">{[product.brand, product.category].filter(Boolean).join(' · ') || 'Community-added item'}</p>
        </div>
      </header>

      <Compare listings={listings} vouchers={vouchers} nowIso={now.toISOString()} />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink-2">Seen it cheaper somewhere else?</span>
        <Link href={`/post?tab=listing&product=${encodeURIComponent(product.id)}`} className="btn-ghost">+ Add a store link</Link>
      </div>

      {series.length > 0 && <PriceChart series={series} reports={chartReports} />}

      <section id="reports" className="scroll-mt-20">
        <h2 className="mb-3 text-lg font-bold">What people paid <span className="text-sm font-normal text-muted">({reports.length})</span></h2>
        {reports.length > 0 ? (
          <ul className="card divide-y divide-line">
            {reports.map(r => (
              <li key={r.id} className="flex gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-lg font-bold tabular">{formatSGD(r.paidCents)}</span>
                    {r.listedCents && r.listedCents > r.paidCents && <span className="text-xs text-muted line-through tabular">{formatSGD(r.listedCents)}</span>}
                    <PlatformBadge platform={r.platform} size="sm" />
                  </div>
                  <p className="mt-0.5 text-sm text-ink-2">{r.howNote}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>{r.nickname || 'anonymous'} · {relativeTime(r.createdAt, now)}</span>
                    <SourceTag source={r.source} />
                    <HelpfulButton reportId={r.id} count={r.helpfulVotes} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card p-4 text-sm text-ink-2">No reports yet. Bought it? Be the first.</p>
        )}

        <details className="card mt-3 p-4" open={reports.length === 0}>
          <summary className="cursor-pointer font-semibold">Post what you paid</summary>
          <div className="mt-3">
            <ReportForm product={product} platforms={platforms.length ? platforms : PLATFORM_IDS} />
          </div>
        </details>
      </section>

      {usesSample && <SampleDataNotice />}
    </div>
  );
}
