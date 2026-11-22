import Link from 'next/link';
import { formatSGD } from '@/lib/money';
import { PLATFORMS } from '@/lib/platforms';
import type { PriceQuote, Product } from '@/lib/types';
import { PlatformDot } from './ui';

export interface ProductSummary {
  product: Product;
  best?: PriceQuote;
  highestListedCents?: number;
  storeCount: number;
}

/** One calm row: picture, name, best price. */
export function ProductRow({ summary }: { summary: ProductSummary }) {
  const { product, best, highestListedCents, storeCount } = summary;
  const saving = best && highestListedCents ? highestListedCents - best.effectiveCents : 0;
  return (
    <Link href={`/p/${encodeURIComponent(product.id)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
      <div aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface-2 text-2xl">{product.imageEmoji}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{product.name}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          {best && <><PlatformDot platform={best.listing.platform} size={6} />{PLATFORMS[best.listing.platform].name} · </>}
          {storeCount} store{storeCount === 1 ? '' : 's'}
        </div>
      </div>
      <div className="shrink-0 text-right">
        {best ? <div className="text-base font-bold tabular">{formatSGD(best.effectiveCents)}</div> : <div className="text-sm text-muted">–</div>}
        {saving > 0 && <div className="text-xs font-semibold text-good tabular">save {formatSGD(saving)}</div>}
      </div>
    </Link>
  );
}
