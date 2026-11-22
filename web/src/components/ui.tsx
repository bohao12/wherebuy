import type { DataSource, PlatformId } from '@/lib/types';
import { PLATFORMS } from '@/lib/platforms';

export function PlatformBadge({ platform, size = 'md' }: { platform: PlatformId; size?: 'sm' | 'md' }) {
  const p = PLATFORMS[platform];
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
      <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
      {p.name}
    </span>
  );
}

export function SourceTag({ source }: { source: DataSource }) {
  if (source === 'community') return <span className="chip">Community</span>;
  if (source === 'affiliate') return <span className="chip">Live</span>;
  return <span className="chip" title="Illustrative sample data, not a live price">Sample</span>;
}

export function Notice({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'good' }) {
  return (
    <div className={`rounded-xl px-4 py-3 text-sm ${tone === 'good' ? 'bg-good-bg text-ink' : 'bg-warn-bg text-ink'}`} role="status">
      {children}
    </div>
  );
}

export function SampleDataNotice() {
  return (
    <Notice>
      <strong>Sample data.</strong> Prices and vouchers marked “Sample” are examples so you can try the app. Community
      posts are real user input. Always check the final price in the platform&apos;s app before paying.
    </Notice>
  );
}
