import Link from 'next/link';
import { formatSGD } from '@/lib/money';
import type { PriceQuote, Product } from '@/lib/types';
import { PlatformBadge } from './ui';

export interface ProductSummary {
  product: Product;
  best?: PriceQuote;
  highestListedCents?: number;
  storeCount: number;
}

export function ProductCard({ summary }: { summary: ProductSummary }) {
  const { product, best, highestListedCents, storeCount } = summary;
  const saving = best && highestListedCents ? highestListedCents - best.effectiveCents : 0;
  return (
    <Link href={`/p/${encodeURIComponent(product.id)}`} className="card flex gap-3 p-3 transition-colors hover:bg-surface-2">
      <div aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-surface-2 text-3xl">{product.imageEmoji}</div>
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-sm font-semibold leading-snug">{product.name}</div>
        {best ? (
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-lg font-bold tabular">{formatSGD(best.effectiveCents)}</span>
            <PlatformBadge platform={best.listing.platform} size="sm" />
          </div>
        ) : (
          <div className="mt-1 text-sm text-muted">No prices yet</div>
        )}
        <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted">
          <span>{storeCount} store{storeCount === 1 ? '' : 's'}</span>
          {saving > 0 && <span className="font-semibold text-good">Save {formatSGD(saving)} vs. highest</span>}
        </div>
      </div>
    </Link>
  );
}
