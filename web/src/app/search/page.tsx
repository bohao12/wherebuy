import Link from 'next/link';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getRepo } from '@/lib/server';
import { parseProductLink } from '@/lib/links';
import { PLATFORMS, PLATFORM_IDS } from '@/lib/platforms';
import { summarize } from '@/lib/summaries';
import { ProductRow } from '@/components/ProductCard';
import { SearchBox } from '@/components/SearchBox';
import { Notice, PlatformBadge } from '@/components/ui';

export const metadata: Metadata = { title: 'Search' };

export default function SearchPage({ searchParams }: PageProps<'/search'>) {
  return (
    <Suspense fallback={<div className="card h-40 animate-pulse" aria-busy="true" />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<'/search'>['searchParams'] }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? '').trim().slice(0, 2000);
  await connection();
  const repo = getRepo();

  const link = parseProductLink(q);
  if (link && 'externalId' in link) {
    const known = repo.findByLink(link.platform, link.externalId);
    if (known) redirect(`/p/${encodeURIComponent(known.id)}`);
  }

  const products = link ? [] : repo.searchProducts(q);
  const summaries = summarize(repo, products, repo.allVouchers(), new Date());

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <SearchBox defaultValue={link ? '' : q} />

      {link && 'shortLink' in link && (
        <Notice>
          That&apos;s a {PLATFORMS[link.platform].name} share link, which hides the product. Open it, then copy the full
          address from your browser&apos;s address bar and paste it here.
        </Notice>
      )}

      {link && 'externalId' in link && (
        <div className="card p-4">
          <div className="flex items-center gap-2"><PlatformBadge platform={link.platform} /> <span className="text-sm text-muted">product {link.externalId}</span></div>
          <h1 className="mt-2 text-lg font-bold">Nobody has added this item yet</h1>
          <p className="mt-1 text-sm text-ink-2">
            Add its price, then paste the same item&apos;s link from other platforms to compare. Takes 30 seconds.
          </p>
          <Link className="btn mt-3" href={`/post?tab=listing&link=${encodeURIComponent(q)}`}>Add this item</Link>
        </div>
      )}

      {!link && (
        <>
          <h1 className="text-lg font-bold">
            {q ? <>Results for “{q}”</> : 'All products'} <span className="text-sm font-normal text-muted">({summaries.length})</span>
          </h1>
          {summaries.length > 0 ? (
            <div className="card divide-y divide-line overflow-hidden">
              {summaries.map(s => <ProductRow key={s.product.id} summary={s} />)}
            </div>
          ) : (
            <div className="card p-4 text-sm text-ink-2">
              No one has compared this yet. Paste a product link to add it, or search each platform directly below.
            </div>
          )}
          {q && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-ink-2">Search “{q}” on each platform</h2>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_IDS.map(p => (
                  <a key={p} href={PLATFORMS[p].searchUrl(q)} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                    <PlatformBadge platform={p} size="sm" /> ↗
                  </a>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
