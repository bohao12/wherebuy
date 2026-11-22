import type { Metadata } from 'next';
import Link from 'next/link';
import { ProfileEditor } from '@/components/ProfileEditor';

export const metadata: Metadata = { title: 'Me' };

export default function MePage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Me</h1>
        <p className="mt-1 text-sm text-ink-2">Tell WhereBuy what applies to you, so prices include the promos you can actually use.</p>
      </div>
      <ProfileEditor />
      <Link href="/about" className="text-sm font-semibold underline">How WhereBuy works</Link>
    </div>
  );
}
