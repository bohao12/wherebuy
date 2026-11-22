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
