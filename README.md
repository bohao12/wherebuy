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
| **Compare** (`/`, `/search`, `/p/[id]`) | Search, or paste a product link. The page leads with your best price; other stores are one row each (tap for the breakdown). Below: deals people found and a 90-day price history. |
| **Voucher map** (`/vouchers`) | 领券地图: every *place* in each app where vouchers hide (voucher centre, Live streams, coin check-in, Mall page, payday and double-day pages, follow-shop, bank promos…). Sorted by **Live now / Check today / Later today / Coming up**, with the next payday and double-day sales. Tick a place once checked (resets daily). Anyone can post "found S$5 off here today", confirm a tap path, or fix a wrong one (old paths are kept). Below it, the specific vouchers people shared, which feed the price maths. |
| **Calculator** (`/calc`) | Works with no community data: type the price and the vouchers you see (or add today's known ones in one tap). It finds the cheapest stack, explains every voucher it didn't use, flags "spend S$X more to unlock…", and can share the result as a deal. |
| **Post** (`/post`) | Post a deal: **checkout screenshot (required)**, the link, and what you paid. New items are created automatically. Also add a store link to a comparison, or share a voucher. |
| **Me** (`/me`) | Your cards/wallets and new-user status, so prices include promos you can actually use. Stored only in your browser. |

## Project layout

```text
web/                      New app (Next.js 16, React 19, Tailwind 4, SQLite)
  src/lib/pricing.ts      Final-price engine: best voucher stack per listing
  src/lib/links.ts        Reads product links (Shopee/Lazada/Amazon/Taobao/Qoo10) without fetching them
  src/lib/vouchers.ts     Shared-voucher list and descriptions
  src/lib/spots.ts        Voucher map schedule: live/today/later/upcoming, campaign calendar
  src/lib/seedSpots.ts    Starting list of voucher places (paths are guesses users correct)
  src/lib/repo.ts, db.ts  SQLite schema (with small migrations) and data access
  src/lib/proof.ts        Screenshot proof: byte-checked PNG/JPEG/WebP, stored in web/data/proofs
  src/lib/seed.ts         Sample data (marked "Sample" in the UI)
  src/app/actions.ts      Server actions: post price, add listing, share voucher, votes
  src/app/proof/[id]      Serves proof screenshots
  src/app/**/page.tsx     Pages
  src/components/         UI (compare, price chart, voucher map, calculator, forms)
docs/DESIGN.md            Why it's built this way, pricing algorithm, voucher map, data sources, roadmap
docs/WORKLOG.md           What was built, current state and next steps
old/                      Previous prototype (browser bot + Expo app), kept for reference only
```

## Data honesty

- **Sample** rows are examples so the app is usable on day one, not live prices.
- **Community** deals need a checkout screenshot as proof (like 什么值得买). The browser shrinks it to 1600px and
  re-encodes it, which removes hidden photo data such as GPS location. Users are asked to cover their name, phone and address.
- Vouchers with 3+ "expired" votes (and more expired than works) drop out of the maths.
- **Live** data from official affiliate APIs is the planned next step (see `docs/DESIGN.md`).

Always confirm the final amount at the platform's checkout. Vouchers run out, and some are personalised per account.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `web/data/wherebuy.db` | SQLite file |
| `PROOF_DIR` | `web/data/proofs` | Uploaded screenshots |

Both live under `web/data/`, which is git-ignored. Back it up if you host the app.

## Before going public

This is a working single-server MVP. Before real users: add moderation (review screenshots, hide bad posts), rate
limiting and spam protection, a hosted database and file storage with backups, and review each platform's affiliate
and brand terms. See "Getting data without waiting for users" in `docs/DESIGN.md` for the launch plan.
