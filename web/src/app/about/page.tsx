import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'How it works' };

export default function AboutPage() {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-5 text-[15px] leading-relaxed">
      <h1 className="text-2xl font-bold tracking-tight">How WhereBuy works</h1>

      <section>
        <h2 className="text-lg font-bold">The price you actually pay</h2>
        <p className="mt-1 text-ink-2">
          A listed price is rarely what you pay. Shopee, Lazada, Amazon.sg, Taobao and Qoo10 each let you stack a shop
          voucher, a platform voucher, a card or wallet promo, a shipping voucher and cashback. WhereBuy tries every
          allowed combination for each store and shows the cheapest. It checks minimum spends in checkout order, so it
          won&apos;t pair two vouchers that can&apos;t both apply.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">Why no bots</h2>
        <p className="mt-1 text-ink-2">
          Earlier versions tried a robot browser that logged in and claimed vouchers. Shopee blocks automated browsers,
          its terms forbid automated access, and holding your login would put your account at risk. So WhereBuy does
          the finding and the maths, and you do the one tap. The voucher run opens each app at the right place, you
          claim it there, and tick it off.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">Where the data comes from</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-2">
          <li><strong>Community</strong>: people post store links, vouchers and the final price they paid. Others vote on whether a voucher still works. Vouchers with more “expired” than “works” votes (3 or more) drop out of the maths.</li>
          <li><strong>Sample</strong>: example data so the app is useful from day one. It is clearly labelled and is not a live quote.</li>
          <li><strong>Live (planned)</strong>: official affiliate data feeds from the platforms, once approved.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">Privacy</h2>
        <p className="mt-1 text-ink-2">
          No accounts. Your cards, new-user status and claimed ticks stay in your browser. Posting is anonymous. A random
          cookie stops the same browser voting twice.
        </p>
      </section>

      <p className="rounded-xl bg-warn-bg px-4 py-3 text-sm">
        Always confirm the final amount in the platform&apos;s checkout. Vouchers run out, and some are personalised.
      </p>
      <Link href="/" className="btn self-start">Start comparing</Link>
    </article>
  );
}
