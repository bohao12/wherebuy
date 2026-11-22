# WhereBuy work log

What was built, why, and where things stand. Newest first. Dates are Singapore time.

## 22 Nov 2026: where things stand

**State:** everything is on `main` and pushed. 86 unit tests pass (`cd web && npm test`). The production build
passes as of the calculator change. The voucher map was checked in the browser only briefly: the page loads with no
errors at phone width and shows the places. Posting finds, editing paths and adding places were **not** clicked
through in the browser.

**To run:** `cd web && npm install && npm run dev`, then open http://localhost:3000. `npm run seed` resets the
sample data.

### Suggested next steps

1. Check the voucher-map tap paths on a real phone and fix the wrong ones in the app (✎ on each place).
2. Click through: post a find, fix a path, add a place. Then run `npm run build`.
3. Seed real vouchers and deals yourself for a while (see DESIGN.md "Getting data without waiting for users").
4. Apply for the Shopee/Lazada affiliate programmes once the site is live.
5. Before letting the public post: moderation, rate limits, hosted database and file storage with backups.

## Changes, in order

### 6. Voucher map (领券地图)
The vouchers that are hard to find aren't secret; they're scattered across many 活动 tabs. The Vouchers tab is now a
map of **places** where vouchers appear (23 sample places across the five apps), sorted by live now / today / later /
coming up, with a payday and double-day calendar. Users tick places daily, post "found S$5 off here", confirm paths,
or fix wrong paths (wiki-style, history kept). Shared specific vouchers remain below the map.
Files: `lib/spots.ts`, `lib/seedSpots.ts`, `components/VoucherMap.tsx`, `app/vouchers/page.tsx`, repo/db/actions.

### 5. Voucher calculator (`/calc`)
Useful with no community data. Enter a price and the vouchers you see (or add today's known ones). It finds the
cheapest stack, explains every unused voucher (min spend and how much short, same type already used, can't
combine, nothing to discount, not eligible), suggests "spend S$X more to unlock…", and "Share as a deal" pre-fills
the post form.

### 4. Screenshot proof + cleaner UI
Deals need a checkout screenshot (like 什么值得买). The browser shrinks it and strips metadata; the server
byte-checks PNG/JPEG/WebP up to 3 MB and serves it from `/proof/[id]`. The UI was decluttered: one best-price hero
per product, one-line rows, details folded away, a single "Sample data" tag. Post forms keep what you typed on error.

### 3. Post a price from a link
"Price I paid" accepts a product link; unknown items are created automatically.

### 2. Rebuild as a web app (`web/`)
Next.js 16 + SQLite, mobile-first and installable. Final-price engine (one voucher per slot: shop → platform →
card → shipping → cashback; exhaustive search, min spends in checkout order), link parser for five platforms
(no fetching), compare pages with price history, community reports and votes, and a profile of cards and new-user
status kept on the device. Sample data is clearly labelled.

### 1. Old prototype moved to `old/`
The old prototype was a browser bot plus Expo app that logged in to Shopee and clicked Claim. It was blocked by
Shopee's anti-bot check, breaks Shopee's terms, and puts accounts at risk. It's kept for reference only.

## Decisions worth remembering

- **No bots, no logins.** Users claim in the official apps with one tap. Auto-claiming into accounts isn't offered:
  there's no official API, and automating taps breaks the platforms' terms. The Taobao/PDD coupon apps also rely on
  the user tapping 领取 themselves.
- **Places over vouchers** for the voucher tab, because places are stable and vouchers aren't.
- **Proof required** for price posts, to keep them trustworthy.
- **Solo-useful first** (calculator, editor-seeded places), community second, official affiliate data third.
