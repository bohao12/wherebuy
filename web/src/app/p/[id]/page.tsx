import Link from 'next/link';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { getRepo } from '@/lib/server';
import { PLATFORMS, PLATFORM_IDS } from '@/lib/platforms';
import type { PlatformId } from '@/lib/types';
import { Compare } from '@/components/Compare';
import { PriceChart, type ChartSeries } from '@/components/PriceChart';
import { ReportForm } from '@/components/ReportForm';
import { DealCard } from '@/components/DealCard';
import { Notice, SamplePill, SectionTitle } from '@/components/ui';

const CHART_ORDER: PlatformId[] = ['lazada', 'shopee', 'taobao', 'amazon', 'qoo10'];

const THANKS: Record<string, string> = {
  report: 'Thanks! Your deal is posted below.',
  listing: 'Thanks! The store price is now part of the comparison.',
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
    <Suspense fallback={<div className="flex flex-col gap-3" aria-busy="true"><div className="card h-20 animate-pulse" /><div className="card h-56 animate-pulse" /></div>}>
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
    // Fixed legend order that matches the colour order.
    .sort((a, b) => CHART_ORDER.indexOf(a.platform) - CHART_ORDER.indexOf(b.platform));
  const chartReports = reports.map(r => ({ platform: r.platform, t: Date.parse(r.createdAt), cents: r.paidCents }));
  const usesSample = listings.some(l => l.source === 'sample');

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      {typeof thanks === 'string' && THANKS[thanks] && <Notice tone="good">{THANKS[thanks]}</Notice>}

      <header className="flex items-center gap-4">
        <div aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-surface text-3xl ring-1 ring-line">{product.imageEmoji}</div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-snug">{product.name}</h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{listings.length} store{listings.length === 1 ? '' : 's'} compared</span>
            {usesSample && <SamplePill />}
          </div>
        </div>
      </header>

      <div>
        <Compare listings={listings} vouchers={vouchers} nowIso={now.toISOString()} />
        <p className="mt-3 text-sm text-muted">
          Cheaper somewhere else? <Link href={`/post?tab=listing&product=${encodeURIComponent(product.id)}`} className="font-semibold text-ink underline">Add a store link</Link>
        </p>
      </div>

      <section id="reports" className="scroll-mt-20">
        <SectionTitle>Deals people found ({reports.length})</SectionTitle>
        {reports.length > 0 && (
          <div className="card divide-y divide-line">
            {reports.map(r => <DealCard key={r.id} report={r} now={now} showProduct={false} />)}
          </div>
        )}
        <details className="card mt-3 overflow-hidden" open={reports.length === 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
            <span>📷 Post the price you paid</span>
            <span aria-hidden className="text-muted">+</span>
          </summary>
          <div className="border-t border-line p-4">
            <ReportForm product={product} platforms={platforms.length ? platforms : PLATFORM_IDS} />
          </div>
        </details>
      </section>

      {series.length > 0 && <PriceChart series={series} reports={chartReports} />}
    </div>
  );
}
