import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { NavBar, NavLinks } from '@/components/NavBar';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'WhereBuy: the lowest price you can actually pay', template: '%s · WhereBuy' },
  description:
    'Compare Shopee, Lazada, Amazon.sg, Taobao and Qoo10 by the final price after vouchers, card promos and cashback. Claim every voucher from one checklist.',
  applicationName: 'WhereBuy',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f5f1' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0d0d' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-4">
            <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-lg bg-btn text-btn-ink text-sm">W</span>
              WhereBuy
            </Link>
            <Suspense fallback={<NavLinks variant="top" pathname={null} />}>
              <NavBar variant="top" />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 md:pb-12">{children}</main>
        <footer className="mx-auto hidden w-full max-w-5xl px-4 pb-8 text-xs text-muted md:block">
          WhereBuy compares prices and points you to vouchers. You claim and buy in each platform&apos;s own app; WhereBuy
          never logs in for you. <Link className="underline" href="/about">How it works</Link>
        </footer>
        <Suspense fallback={<NavLinks variant="bottom" pathname={null} />}>
          <NavBar variant="bottom" />
        </Suspense>
      </body>
    </html>
  );
}
