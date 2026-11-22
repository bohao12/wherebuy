import Link from 'next/link';
import { formatSGD } from '@/lib/money';
import { PLATFORMS } from '@/lib/platforms';
import { relativeTime } from '@/lib/time';
import type { PriceReport } from '@/lib/types';
import { PlatformDot, ProofThumb } from './ui';
import { HelpfulButton } from './VoteButtons';

interface Props {
  report: PriceReport & { productName?: string; imageEmoji?: string };
  now: Date;
  /** On a product page the product name is already shown. */
  showProduct?: boolean;
}

/** A price someone paid, 什么值得买 style: proof picture, price, where, how. */
export function DealCard({ report: r, now, showProduct = true }: Props) {
  const off = r.listedCents && r.listedCents > r.paidCents ? r.listedCents - r.paidCents : 0;
  return (
    <article className="flex gap-3 px-4 py-3">
      {r.proofId ? (
        <ProofThumb proofId={r.proofId} />
      ) : (
        <div aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-surface-2 text-3xl">{r.imageEmoji ?? '🧾'}</div>
      )}
      <div className="min-w-0 flex-1">
        {showProduct && r.productName && (
          <Link href={`/p/${encodeURIComponent(r.productId)}#reports`} className="line-clamp-1 text-[15px] font-medium hover:underline">
            {r.productName}
          </Link>
        )}
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-bold tabular">{formatSGD(r.paidCents)}</span>
          {off > 0 && <span className="text-xs font-semibold text-good tabular">{formatSGD(off)} off</span>}
        </div>
        <p className="line-clamp-2 text-sm text-ink-2">{r.howNote}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1"><PlatformDot platform={r.platform} size={6} />{PLATFORMS[r.platform].name}</span>
          <span>· {r.nickname || 'anonymous'} · {relativeTime(r.createdAt, now)}</span>
          {r.proofId && <span className="font-semibold text-good">· ✓ screenshot</span>}
          {!showProduct && <HelpfulButton reportId={r.id} count={r.helpfulVotes} />}
        </div>
      </div>
    </article>
  );
}
