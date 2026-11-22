# WhereBuy design notes

Written 22 November 2026, when the project was rebuilt from scratch. The previous prototype is in `old/`.

## Goal

People shouldn't have to hunt for vouchers all over each shopping app, and should be able to see which platform is
really cheapest for an item **after** vouchers. Inspired by 什么值得买 and 历史价格查询 (community-reported final
prices plus price history), and by how Chinese shopping apps hide coupons everywhere.

## Why the old approach was dropped

The old prototype drove a headless browser (and later an Android accessibility service) that logged in to Shopee and
clicked "Claim". It could not work as a product:

- Shopee's anti-bot check blocked the automated browser (`/verify/traffic/error`), and logging in from it failed.
- Shopee SG's Terms (section 3.1) forbid automated access without written permission. Accounts can be suspended.
- The server would have to hold every user's shopping-app session, a security liability.
- Many vouchers are personalised per buyer, so one account's scan doesn't tell another user what they'd get.

The Chinese "hidden coupon" apps mostly work through platform **affiliate programs** (e.g. 淘宝联盟), not scraping.
什么值得买 works because people report prices by hand. WhereBuy follows those two models.

## Approach

1. **Do the finding and the maths; let the user do the one tap.** The voucher run lists every voucher with a link into
   the platform app and the menu path. The user claims it there and ticks it off (stored on their device).
2. **Rank by final price, personalised.** The shopper's cards, wallets and new-user status (kept in localStorage) decide
   which promos count.
3. **Community data first.** People post store links, vouchers and what they paid. Voting keeps vouchers fresh.
4. **Official data later.** Affiliate APIs (below) can fill listing prices automatically and earn commission on clicks.

## Final-price algorithm (`web/src/lib/pricing.ts`)

Checkouts allow at most one voucher per *slot*, applied in order:

```text
merchandise: shop voucher → platform voucher → card/wallet promo
shipping:    shipping voucher (never more than the shipping fee)
after:       cashback (lowers effective cost, not what you pay now)
```

For each listing, the engine filters vouchers the shopper can use (platform, dates, seller, Mall-only, new-user, card,
not reported dead). Then it tries **every** combination of one-or-none per slot, at most 12 candidates per slot. Each
minimum spend is checked against the subtotal left at that point in the order. It keeps the lowest effective cost; ties
go to the lower pay-now amount, then fewer vouchers.

Being exhaustive matters. On an S$62 item, a S$5 shop voucher (min S$40) followed by a S$10 platform voucher (min S$60)
is invalid, because the subtotal drops to S$57. "Biggest first" gets this wrong; the engine picks platform-only
(S$52). The unit tests in `pricing.test.ts` cover this and the other rules.

Money is integer cents throughout. Percentages are basis points and round down.

Known simplifications:

- One item (× quantity) per order. No multi-item baskets or shop-level min-spend pooling yet.
- Coins and points are ignored.
- The platform's real stacking rules can differ by campaign; the slot model is the common case.

## Data model (SQLite, `web/src/lib/db.ts`)

`products` · `listings` (product × platform × external id, with price history in `price_points`) · `vouchers` (slot,
kind, amount/percent, cap, min spend, eligibility, claim link and steps, votes) · `reports` (what someone paid) ·
`votes` (one per anonymous browser cookie per item).

Product links are parsed from the URL only (`links.ts`). Nothing is fetched from the platforms, so platform anti-bot
blocks don't matter. Share short links (shp.ee, s.lazada.sg…) are rejected with instructions, because reading them
would need a request.

## Screenshot proof (like 什么值得买)

Every community deal ("I paid S$X") needs a screenshot of the checkout or order page.

- **In the browser:** the image is re-drawn at most 1600px on its long side as JPEG (`lib/shrinkImage.ts`). This keeps
  uploads small and drops hidden photo metadata (GPS location, device). The form asks people to cover their name, phone
  and address.
- **On the server:** the image is checked by its first bytes (PNG/JPEG/WebP only, max 3 MB), whatever the file name says.
  It's saved under a random id in `web/data/proofs` (`lib/proof.ts`). `/proof/[id]` serves it with `nosniff` and a
  locked-down Content-Security-Policy.
- Deals with proof show a thumbnail and "✓ screenshot". Sample deals have none.
- Not done yet: reading the price from the screenshot automatically (OCR), and moderation tools to review or hide posts.

## Layout rules

After the first version felt cluttered, the screens follow these rules:

- One big number per item (your best price); everything else in one quiet line beneath it.
- At most one tag per item. "Sample data" appears once per page, not on every row.
- Details are folded away until tapped: the price breakdown ("How?"), other stores' breakdowns, and how to claim
  a voucher with its votes.
- Short copy: one line under each title.

## Why not auto-claim every voucher into the account?

Shopee and Lazada offer no API for another app to claim vouchers into a buyer's account. The only way is automating
taps in the user's app or browser (the old prototype's approach). That breaks Shopee's terms, risks account bans,
and conflicts with Google Play's accessibility rules. The Taobao/PDD "hidden coupon" apps don't do it either: they
use affiliate coupon links (淘宝联盟). The user taps the link, the Taobao app opens on the coupon, and the user claims
it. WhereBuy's voucher run follows that same one-tap model. The platforms' own checkout already picks the best
voucher you have claimed.

## Getting data without waiting for users

A community app is empty until people post. Ways to be useful before that, roughly in order of effort:

1. **Useful with zero posts: a "price calculator".** You enter the price and the vouchers you see in the app, and
   WhereBuy works out the best stack. That works alone on day one, and offering "share this as a deal" afterwards turns
   solo use into posts. *(Built: `/calc`. It reuses `pricing.ts`, and `explainUnused()` says why each voucher was left
   out: minimum spend not reached (and by how much), a better voucher in the same slot, can't be combined, nothing to
   discount, or not eligible.)*
2. **Seed it yourself, like 什么值得买's editors did.** Post the big public vouchers (daily, payday, 11.11, bank promos)
   and a few popular products each week. A few minutes a day covers the voucher run for everyone.
3. **Official affiliate data feeds.** Shopee Affiliate Open API, Lazada affiliates, Amazon Creators API, Involve Asia.
   They fill product prices and price history automatically, and "Buy" links earn commission. Approval usually needs a
   live site with some content, so do 1–2 first.
4. **Make posting effortless.** Read the price from the uploaded screenshot (OCR) so posting is "paste link + add
   screenshot". On Android, add WhereBuy to the share menu so "Share → WhereBuy" from the Shopee app pre-fills the link.
5. **Partner with deal communities** (Telegram channels, HardwareZone deal threads) with permission, rather than
   copying their posts.

Not recommended: scraping Shopee or Lazada pages, or a browser extension that reads them automatically. Shopee's terms
forbid automated access, and that is the trap the old prototype fell into.

## Voucher map (领券地图)

The real problem in Shopee/Lazada/Taobao/PDD isn't that vouchers are secret. They're scattered across many 活动 tabs
(Live streams, coin and game pages, Mall, payday and double-day pages, follow-shop rewards, bank promos), and people
miss them. Individual vouchers change daily, but the **places** where they appear are stable. So the Vouchers tab
is a map of places, not a feed of vouchers.

- **Place** (`spots` table): app, name, tap path ("Me → My Vouchers → Get more"), what you usually get, a schedule,
  and an optional platform link.
- **Schedules** (`lib/spots.ts`, Singapore time): `daily` (new at 12am), `window` (e.g. Live 8–10pm),
  `dates` ("25,26,27" for payday, or "double" for 9.9, 10.10…) and `anytime`. Places sort into Live now → Check
  today → Later today → Coming up, and places you've ticked today sink to the bottom. A campaign strip shows the next
  payday and double-day sales.
- **Ticks** are per device and reset daily (stored with the voucher ticks as `spot:<id>`).
- **Community upkeep:** "Found something here today?" (`spot_finds`, shown as "🔥 3 found today"); "✓ Path is right"
  (one per browser); "✎ Path is wrong, fix it" is a wiki-style edit. It applies immediately, the old path goes to
  `spot_edits`, and confirmations reset.
- **Starting data** (`lib/seedSpots.ts`): 23 places across the five apps. The paths are best guesses written without
  access to the apps and are marked "path not checked yet" until someone confirms them.
- Specific vouchers (with amounts and minimum spends) still exist below the map. They feed the price comparison and
  calculator.

Possible next steps: link each shared voucher to the place it came from; notify when a "Live now" window opens;
spam limits on edits; per-place edit history view.

## Roadmap

1. **Live listing prices via affiliate APIs.** Shopee's Affiliate Open API gives product offers with prices and
   commission rates (it needs an approved affiliate account; no voucher endpoint was found). Lazada, Amazon (Creators
   API) and Involve Asia offer similar feeds. Add a `source = 'affiliate'` adapter that upserts listings and price
   points on a schedule.
2. **Affiliate links** on "Buy" buttons, for revenue and the 返利 (cashback) model.
3. **Price alerts**: watch a product and get notified when *your* final price drops.
4. **Moderation**: report/hide posts, rate limits, optional accounts for trusted posters.
5. **Native wrapper** (Capacitor or Expo) if push notifications or app-store presence are needed. The website already
   installs to a home screen.

## Competitors seen (Nov 2026)

Listed-price history: AliPrice extensions, BeeCost, Shoppin (Shopee only). Cross-store comparison: BuyWhere. Deals and
cashback: ShopBack, Telegram deal channels. None found that ranks stores by the **final price after stacking vouchers
and card promos** for Singapore, or that crowdsources that final price. That is WhereBuy's niche. The hard part is
getting enough people posting, not the technology.
