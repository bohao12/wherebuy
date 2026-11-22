import Link from 'next/link';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRepo } from '@/lib/server';
import { PLATFORM_IDS } from '@/lib/platforms';
import { ListingForm, VoucherForm } from '@/components/PostForms';
import { ReportForm } from '@/components/ReportForm';

export const metadata: Metadata = { title: 'Post' };

const TABS = [
  { id: 'report', label: 'Price I paid', blurb: 'Bought something? Share the final price and how you got it.' },
  { id: 'listing', label: 'Store link', blurb: 'Paste a product link to add a store’s price to a comparison.' },
  { id: 'voucher', label: 'Voucher', blurb: 'Found a voucher? Add it to everyone’s voucher run.' },
] as const;

export default function PostPage({ searchParams }: PageProps<'/post'>) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Post</h1>
      <Suspense fallback={<div className="card h-80 animate-pulse" aria-busy="true" />}>
        <PostBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

async function PostBody({ searchParams }: { searchParams: PageProps<'/post'>['searchParams'] }) {
  const sp = await searchParams;
  const tab = TABS.find(t => t.id === one(sp.tab)) ?? TABS[0];
  await connection();
  const products = getRepo().searchProducts('');

  return (
    <>
      <nav className="grid grid-cols-3 gap-1 rounded-full bg-surface-2 p-1" aria-label="What to post">
        {TABS.map(t => (
          <Link key={t.id} href={`/post?tab=${t.id}`} aria-current={t.id === tab.id ? 'page' : undefined}
            className="rounded-full py-2 text-center text-sm font-semibold text-ink-2 aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-sm">
            {t.label}
          </Link>
        ))}
      </nav>
      <section className="card p-4">
        <p className="mb-4 text-sm text-ink-2">{tab.blurb}</p>
        {tab.id === 'report' && (
          <ReportForm products={products} platforms={PLATFORM_IDS}
            defaults={{ paid: one(sp.paid).slice(0, 12), listed: one(sp.listed).slice(0, 12), how: one(sp.how).slice(0, 240) }} />
        )}
        {tab.id === 'listing' && <ListingForm products={products} defaultLink={one(sp.link).slice(0, 2000)} defaultProductId={one(sp.product)} />}
        {tab.id === 'voucher' && <VoucherForm />}
      </section>
      <p className="text-xs text-muted">
        Posts are public and anonymous. In screenshots, cover your name, phone, address and order number.
      </p>
    </>
  );
}
