import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <div className="text-4xl" aria-hidden>🔎</div>
      <h1 className="text-xl font-bold">We couldn&apos;t find that</h1>
      <p className="text-sm text-ink-2">The item may have been removed. Try searching for it instead.</p>
      <Link href="/" className="btn">Back to compare</Link>
    </div>
  );
}
