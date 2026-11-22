# WhereBuy

**The lowest price you can actually pay**, across Shopee, Lazada, Amazon.sg, Taobao and Qoo10 in Singapore.

WhereBuy prices every store *after* the best stack of vouchers, card promos, shipping vouchers and cashback. It gives you
one checklist of every voucher worth claiming today, and lets people post the final price they paid (like 什么值得买 /
历史价格).

It's a website (mobile-first, installable on a phone home screen). There are no bots and no logins: WhereBuy does the
finding and the maths, and you claim and buy in each platform's own app.

## Run it

Needs Node.js 24.

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:3000. On first run it creates `web/data/wherebuy.db` (SQLite) with labelled sample data.

| Command (in `web/`) | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit tests (pricing engine, link reader, database, vouchers) |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run build` then `npm start` | Production build and server |
| `npm run seed` | Reset the database to fresh sample data (safe while the dev server runs) |

To try it on your phone, run `npm run dev` and open `http://<your-computer's-LAN-IP>:3000` on the same Wi-Fi.

## What's in it

| Page | Purpose |
| --- | --- |
| **Compare** (`/`, `/search`, `/p/[id]`) | Search, or paste a product link. Each store is ranked by final price, with a breakdown, a 90-day price history and community price reports. |
| **Vouchers** (`/vouchers`) | Today's voucher run: every voucher across the five apps in one list. "Start the run" steps through them one at a time: open the app, claim, tick. Ticks reset daily for daily vouchers. |
| **Post** (`/post`) | Post the price you paid (paste a link; new items are created automatically), add a store link to a comparison, or share a voucher. |
| **Me** (`/me`) | Your cards/wallets and new-user status, so prices include promos you can actually use. Stored only in your browser. |

## Project layout

```text
web/                      New app (Next.js 16, React 19, Tailwind 4, SQLite)
  src/lib/pricing.ts      Final-price engine: best voucher stack per listing
  src/lib/links.ts        Reads product links (Shopee/Lazada/Amazon/Taobao/Qoo10) without fetching them
  src/lib/vouchers.ts     Voucher run list and descriptions
  src/lib/repo.ts, db.ts  SQLite schema and data access
  src/lib/seed.ts         Sample data (marked "Sample" in the UI)
  src/app/actions.ts      Server actions: post price, add listing, share voucher, votes
  src/app/**/page.tsx     Pages
  src/components/         UI (Compare table, price chart, voucher run, forms)
docs/DESIGN.md            Why it's built this way, the pricing algorithm, data sources, roadmap
old/                      Previous prototype (browser bot + Expo app), kept for reference only
```

## Data honesty

- **Sample** rows are examples so the app is usable on day one, not live prices.
- **Community** rows are user posts. Vouchers with 3+ "expired" votes (and more expired than works) drop out of the maths.
- **Live** data from official affiliate APIs is the planned next step (see `docs/DESIGN.md`).

Always confirm the final amount at the platform's checkout. Vouchers run out, and some are personalised per account.

## Before going public

This is a working single-server MVP. Before real users: add moderation and rate limiting for posts, spam protection,
a hosted database with backups, and review each platform's affiliate and brand terms.
