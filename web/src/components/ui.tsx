import type { PlatformId } from '@/lib/types';
import { PLATFORMS } from '@/lib/platforms';

export function PlatformDot({ platform, size = 8 }: { platform: PlatformId; size?: number }) {
  return <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: PLATFORMS[platform].color }} />;
}

export function PlatformBadge({ platform, size = 'md' }: { platform: PlatformId; size?: 'sm' | 'md' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
      <PlatformDot platform={platform} />
      {PLATFORMS[platform].name}
    </span>
  );
}

/** One quiet pill for a whole page, instead of tagging every row. */
export function SamplePill() {
  return (
    <span className="chip" title="Example data so you can try the app, not live prices">Sample data</span>
  );
}

export function Notice({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'good' }) {
  return (
    <div className={`rounded-xl px-4 py-3 text-sm ${tone === 'good' ? 'bg-good-bg text-ink' : 'bg-warn-bg text-ink'}`} role="status">
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-base font-bold">{children}</h2>
      {action && <div className="shrink-0 text-sm">{action}</div>}
    </div>
  );
}

/** Thumbnail of a price report's screenshot; opens the full image. */
export function ProofThumb({ proofId, size = 64 }: { proofId: string; size?: number }) {
  return (
    <a href={`/proof/${proofId}`} target="_blank" rel="noopener noreferrer" className="relative block shrink-0 overflow-hidden rounded-xl bg-surface-2 ring-1 ring-line" style={{ width: size, height: size }} aria-label="Open the price screenshot">
      {/* eslint-disable-next-line @next/next/no-img-element -- user uploads served by our own route */}
      <img src={`/proof/${proofId}`} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
    </a>
  );
}
