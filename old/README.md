# WhereBuy

A mobile-first Expo / React Native app with a web version for testing. It controls a local browser agent for **Shopee Singapore and Lazada Singapore**, with an exact basket-discount optimizer.

## What works now

- Observe → choose one supported action → click → re-observe → verify the same voucher.
- Optional automatic claims, with separate discovered, confirmed, unavailable, failed and uncertain states.
- Local visible-browser sign-in from Settings; session state remains in backend memory.
- Exact search over up to 18 complete voucher rules: minimum spend, caps, seller/item scope, claim state, dates, channel/payment restrictions, conflicts, stacking and application order.
- Demo mode that runs the real browser/extractor/claim logic on fictional vouchers, then calculates a fictional basket result.
- Shared mobile/web interface, live task/history updates, cancellation and configurable backend connection.
- Experimental Android Shopee collector with a fixed navigation/claim sequence and floating Stop button; requires a native build and explicit accessibility access.

**This is an experimental, single-user prototype.** Website selectors, authenticated claiming and Android screen controls still require live validation. Raw card text does not establish complete pricing rules. Incomplete live offers are listed as unknown and excluded from verified savings. There is no automatic product/seller comparison, checkout verification, or order placement. Android phone control is limited to experimental Shopee support; iOS and Lazada native control are not implemented.

Read the [current algorithm](docs/AGENT_ALGORITHM.md) and the [initial project review](docs/PROJECT_REVIEW.md).

For collection inside the installed Android Shopee app, see the [Android prototype and installation guide](docs/ANDROID_PROTOTYPE.md). This uses the phone's existing Shopee login instead of the browser sign-in below.

## Quick start (PowerShell)

The checked-in dependencies were validated with Node.js 24.15.0.

Terminal 1:

```powershell
cd backend
npm ci
npx playwright install chromium
Copy-Item .env.example .env
npm run dev
```

Terminal 2:

```powershell
cd frontend
npm ci
npm run web
```

Open the URL printed by Expo, normally `http://localhost:8081`. Demo mode and **Automatically claim vouchers** are initially enabled. Press **Try demo scan**, then open Tasks and History.

The fictional S$80 basket plus S$3 shipping has three claimable vouchers. The agent confirms the claims before pricing them, and obtains **S$67.50**: S$5 shop discount, S$7.50 platform discount, and S$3 shipping discount. No shopping website is contacted in demo mode. Turn automatic claiming off to compare discovery-only behavior.

## Try a live account session

1. In Settings, press **Open shopee sign-in** or **Open lazada sign-in**.
2. A browser opens on the computer running the backend. Log in yourself in that browser.
3. Return to WhereBuy and press **Save session**. The browser closes and matching platform cookies/local storage are retained in backend memory. A saved session is not proof that the platform will accept later automated requests.
4. On Coupons, turn Demo mode off and enter a full HTTPS Singapore shop, product or voucher page URL. Expand shortened share links first.
5. Leave automatic claiming on to attempt supported Claim/Collect buttons, or turn it off for discovery only. An optional subtotal/shipping input supplies a simple basket; live vouchers without complete reviewed pricing rules cannot contribute verified savings.
6. Check Tasks for the stop reason and History for each claim's state/evidence. Use **Clear session** in Settings to remove the saved session.

The sign-in window expires after five minutes. WhereBuy does not read your password or export session material in task responses. Session data is not persisted to disk. It also does not copy the logged-in session from an existing phone shopping app or ordinary browser profile. Some device-bound sessions may not work when transferred between contexts.

No personal account was used to validate this new flow. Earlier bounded guest checks on 1 October 2026 reached Shopee traffic verification; Lazada's homepage loaded but exposed no matching voucher cards in that scan. These observations do not validate authenticated claiming. Account restrictions remain possible; the agent does not bypass verification. Refer to the platform's terms and the discussion in the review before connecting an account.

## Mobile and web architecture

```text
Expo interface (Android / iOS / web)
        │ REST + WebSocket
        ▼
Local Node.js backend
        ├─ Shopee / Lazada browser adapters
        ├─ Observe–act–verify claim agent
        ├─ Complete-rule basket optimizer
        └─ In-memory tasks, screenshots and sessions
```

For browser tasks, the backend computer runs the browser, including the visible sign-in window. The separate Android collector runs on the phone and attempts supported Shopee controls. It keeps observations on the phone and does not require a backend connection. Chinese platform source files are retained for reference but disabled in the API and interface.

For a physical phone:

1. Set `HOST=0.0.0.0` in `backend/.env` for trusted LAN testing. Allow port 3001 through your local firewall if needed.
2. Set `EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_LAN_IP:3001` in `frontend/.env` and restart Expo. Both devices must reach that address.
3. Run `npm run start` in `frontend` and use an Expo Go/development build compatible with this project's SDK. A local iOS simulator requires macOS.

Settings can change/test the backend origin for the current app session. Environment configuration persists across reloads. Defaults derive the host from the web page or Expo development host; Android falls back to its emulator host. Add any LAN web origin to backend `ALLOWED_ORIGINS`. HTTPS web hosting requires an HTTPS backend/WSS.

Physical Android/iOS device testing is still outstanding. A phone-width browser test is not a substitute for device testing.

## Configuration

| Variable | File | Default / purpose |
| --- | --- | --- |
| `HOST` | backend `.env` | `127.0.0.1`; opt into trusted LAN testing explicitly |
| `PORT` | backend `.env` | `3001` |
| `ALLOWED_ORIGINS` | backend `.env` | Localhost / 127.0.0.1 origins at ports 8081 and 19006 |
| `HEADLESS` | backend `.env` | `true` for scan browsers; the separate sign-in browser is always visible |
| `BROWSER_CHANNEL` | backend `.env` | Empty uses bundled Chromium; `chrome` or `msedge` uses the installed browser for both sign-in and scans |
| `EXPO_PUBLIC_API_URL` | frontend `.env` | Backend origin; never put credentials in public environment variables |

Singapore workflows do not use the paused legacy Vision AI service or require an AI API key.

If Windows reports `browserType.launch: spawn UNKNOWN` and a side-by-side configuration error for bundled Chromium, set `BROWSER_CHANNEL=chrome` (with Chrome installed) or `msedge` in `backend/.env`, then restart the backend. This uses a separate automation session, not your existing browser profile.

## API

- `GET /api/health`, `GET /api/platforms`
- `POST /api/tasks`: `{ "platform": "shopee", "targetUrl": "https://shopee.sg/", "options": { "demo": true, "autoClaim": true, "maxActions": 20, "maxPages": 3, "maxScrolls": 3 } }`
- Optional `basket` on task creation; demo tasks receive a default fictional basket. Live baskets must match the task platform.
- `GET /api/tasks`, `GET /api/tasks/:id`, `GET /api/tasks/:id/screenshot`
- `POST /api/tasks/:id/cancel`: stops the browser and preserves the cancelled state.
- `GET /api/session/:platform`: session presence only, never credentials.
- `POST /api/session/:platform/login`, `POST /api/session/:platform/complete`, `DELETE /api/session/:platform`
- `POST /api/session` remains available for advanced local Playwright cookie import. Omitted task cookies use the saved session; explicit `[]` means guest. Demo always means guest.
- `POST /api/optimize`: `{ "basket": ..., "rules": [...] }`; see `basketOptimizer.ts` and `optimizer.test.ts` for the validated schema/examples.

The API defaults to discovery-only unless `autoClaim: true` is supplied. The interface explicitly sends its automatic-claiming toggle. No checkout or payment action is exposed.

## Limits and correctness

- Defaults: 3 pages, 3 scroll steps per page, 20 claim/panel actions. Maximums: 5 pages, 8 scrolls, 30 actions and 90 seconds per task.
- Up to 2 active tasks, 100 retained tasks, 500 observations and 500 recent logs per task; history is cleared on backend restart.
- Only exact, supported claim controls are clicked. Redeem/coin-spending controls and generic confirmations are excluded.
- Claim success needs an explicit owned state on the same card. Missing/ambiguous confirmation stops the task instead of being retried or reported as success.
- Coverage is always partial. Stable identity is page-scoped; cross-page duplicate aliases, image-only offers, unsupported panels and unrecognised markup may be missed.
- Optimizer results are exact only for the supplied basket, eligible candidates and encoded rules. They are not checkout-verified or globally cheapest. Unknown rules/eligibility stay unknown. The current monetary-allocation convention must be verified against each platform.

All connected clients share one local workspace. The backend has no multi-user authentication or account isolation. Screenshots can include account information. Use it only on a trusted computer/network, not as a public service. Production deployment requires authentication, session isolation, secure persistence and stronger network controls.

## Validation

```powershell
cd backend
npm run build
npm test
cd ../frontend
npm run typecheck
npm run build:web
cd ../backend
npm run test:web
```

`test:web` requires the frontend export and free ports 3001/8081. It checks the fictional claim-and-optimize flow at phone width and writes screenshots under `backend/test-results/`. Tests do not use shopping accounts or claim real vouchers. `npm run check:live` is an optional bounded **guest, discovery-only** homepage check.

## Key files

| File | Responsibility |
| --- | --- |
| `backend/src/services/voucherAgent.ts` | Re-observation, action selection, claim verification and evidence |
| `backend/src/services/basketOptimizer.ts` | Runtime rule validation and exact combination search |
| `backend/src/services/demoPricing.ts` | Fictional basket/rules, attached only in demo mode |
| `backend/src/workflows/singaporeWorkflow.ts` | Browser lifecycle, bounded page exploration and barriers |
| `backend/src/workflows/shopeeWorkflow.ts`, `lazadaWorkflow.ts` | Platform-specific candidate selectors |
| `backend/src/services/browserManager.ts` | Isolated scan contexts and local sign-in/session lifecycle |
| `backend/src/server.ts` | REST, WebSocket, task dispatch and optimizer integration |
| `frontend/components/BasketResult.tsx` | Savings, selected combinations and exclusion reasons |

The existing frontend contains an MIT license. Review licensing for the complete project before distribution.
