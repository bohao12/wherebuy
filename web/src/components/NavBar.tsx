'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/', label: 'Compare', icon: 'M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z' },
  { href: '/vouchers', label: 'Vouchers', icon: 'M3 8a2 2 0 0 0 0 4v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2Zm11-4v14' },
  { href: '/calc', label: 'Calculator', icon: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm2 4h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8' },
  { href: '/post', label: 'Post', icon: 'M12 5v14M5 12h14' },
  { href: '/me', label: 'Me', icon: 'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z' },
];

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/' || pathname.startsWith('/search') || pathname.startsWith('/p/');
  return pathname.startsWith(href);
}

/** Reads the URL to highlight the current tab. Render inside <Suspense> with <NavLinks> as fallback. */
export function NavBar({ variant }: { variant: 'top' | 'bottom' }) {
  return <NavLinks variant={variant} pathname={usePathname() ?? '/'} />;
}

export function NavLinks({ variant, pathname }: { variant: 'top' | 'bottom'; pathname: string | null }) {

  if (variant === 'top') {
    return (
      <nav aria-label="Main" className="ml-auto hidden items-center gap-1 md:flex">
        {ITEMS.map(item => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={pathname && isActive(pathname, item.href) ? 'page' : undefined}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-ink-2 hover:bg-surface-2 aria-[current=page]:bg-surface-2 aria-[current=page]:text-ink"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {ITEMS.map(item => {
          const active = !!pathname && isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active ? 'text-ink' : 'text-muted'}`}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={item.icon} />
              </svg>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
