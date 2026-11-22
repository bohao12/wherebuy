# WhereBuy: code, feasibility and algorithm review

**Implementation update:** The observe–act–verify claim agent, local browser sign-in flow and exact basket optimizer have now been implemented. Read [the current algorithm and validation notes](AGENT_ALGORITHM.md) and the updated [README](../README.md). The findings below describe the initial review/discovery revision; its “not implemented” statements and manual-import recommendation are historical, not the current product direction. Live authenticated claims and checkout pricing remain unvalidated.

Reviewed 1 October 2026, Singapore time. Scope: the checked-in README, backend, Expo screens, task/network code, and active dependencies/build configuration. Chinese workflows were reviewed but are now paused rather than presented as functioning integrations.

## Verdict

**A useful Singapore voucher assistant is feasible. A guaranteed collector of every possible voucher is not supported by this architecture or by the evidence available.** The original implementation was a prototype with incorrect success reporting, not a reliable collector or an optimization algorithm.

Keep Expo for the shared mobile/web interface. Separate discovery, eligibility checking, claiming, and basket pricing. Start with a measurable supported subset of vouchers and a user-assisted checkout handoff. The implementation in this revision establishes an experimental discovery baseline; it is not a finished production integration.

## Findings and disposition

| Priority | Finding in the original code | Impact | Current disposition |
| --- | --- | --- | --- |
| High | `server.ts` returned/broadcast whole tasks containing cookies | Session credentials exposed to every client | Cookies no longer belong to the task model; API/WS tests check redaction |
| High | Cancel only changed task status | Browser kept clicking; completion overwrote cancellation | Abort signal closes the scan context; terminal state cannot be overwritten; tested |
| High | Any URL/platform/options accepted | Arbitrary navigation and unbounded/unsupported requests | Singapore HTTPS allowlist, redirect/request checks, validated cookies/options and bounded scans |
| High | Click success counted as coupon claim success | False claims; even rejected/logged-out clicks looked successful | Active SG adapters never report claims; observations carry unknown eligibility; old claiming code is disabled |
| High | Every AI claim used `analysis.coupons[0]` | Different buttons could all record the first coupon's value | AI coordinate-click path is unreachable in the active API; would need element-to-card association and postconditions before reactivation |
| High | Multiple AI coordinates came from one screenshot | Earlier actions change layout; later clicks can hit the wrong item | No AI coordinate clicks in SG flow; legacy code remains uncorrected and paused |
| Medium | Coupon tabs were visited before collecting | Earlier sections could be skipped | SG scan reads each page before following bounded voucher links |
| Medium | No stable identity/deduplication | Repeated selectors/scrolls inflated counts | Same-page/text/source fingerprint; persisted IDs/timestamps reused in WS; no claim of cross-page global deduplication |
| Medium | Task cookie default `[]` masked stored session fallback | Session endpoint appeared to work but later scans were guests | Omitted cookies use stored session; explicit `[]` means guest; context setup closes on failure |
| Medium | Concurrent browser launches and no global work limits | Orphan browsers and resource exhaustion | Shared launch promise, context cleanup, two active scans, time/history bounds |
| Medium | `localhost` hardcoded in frontend | A physical phone contacted itself | Environment, Metro-host and web-host defaults; a working session-only Settings override |
| Medium | Task updates only mapped existing tasks | New tasks could be absent from mounted Tasks view | Shared reducer upserts task updates; History also subscribes; HTTP snapshot cannot overwrite a newer WS event |
| Medium | WebSocket allowed multiple CONNECTING sockets; disconnect reconnected | Duplicate messages or stale connections | Connection guard, deliberate-disconnect suppression and bounded reconnect behavior |
| Medium | Settings only displayed a success alert | Backend URL, API keys, headless mode and sessions were not actually saved | Removed misleading controls; working connection test/apply and documented backend configuration |
| Medium | Backend TS config omitted DOM types | Browser-side callbacks did not build | DOM/DOM.Iterable included; backend compiles |
| Medium | README overstated supported platforms, stealth and completeness | Expectations exceeded implemented behavior | README now states supported/paused scope, actual validation and limits |
| Medium | Browser fingerprint overrides changed native APIs, and Chromium security flags were disabled | Fragility and weaker browser isolation | Removed the overrides/security-disabling launch arguments; normal isolated Playwright contexts |

The legacy vision service still lacks strong output validation, request deadlines, verified provider/model compatibility, and reliable error reporting. Its parser invents defaults for missing element types and coordinates; broad catch blocks in the Chinese workflows hide failures. These files are retained for reference, **not validated or repaired for reuse**. Adding two names to its prompt would not fix these issues.

## What the platform evidence tells us

Shopee's own Smart Voucher documentation describes buyer-specific, real-time voucher issuance, variable values, eligibility thresholds, and non-guaranteed availability. It also gives a specific stacking rule: Smart Vouchers can combine with platform vouchers but not other shop vouchers. This is direct evidence that a public listing cannot be assumed to enumerate every buyer's offers, and that stacking is conditional. [Shopee Smart Voucher documentation](https://ads.shopee.sg/learn/faq/519/1976).

Lazada documents seller voucher APIs for creating, retrieving and managing seller promotions, including SKU-level rules; it separately states that buyers collect vouchers before redemption. Its Open Platform is aimed at sellers and service providers. These sources do not establish a universal API that lets an unrelated consumer app list or claim every buyer voucher. Partner access must be evaluated for the particular data and permissions needed. [Lazada promotion API introduction](https://open.lazada.com/apps/doc/getting_started), [Lazada Open Platform](https://open.lazada.com/).

**Engineering inference:** combine authorised structured sources where available with user-provided information and bounded web observations. Keep account, channel and checkout conditions explicit. Do not infer Lazada-wide or Shopee-wide stacking rules from one campaign, voucher type, or another country's website.

## Live validation in this revision

The optional guest check used one page and one scroll step per platform, with a 45-second deadline per site, no cookies, and no claiming:

- **Shopee SG:** redirected to `/verify/traffic/error`; detected `verification_required`; zero observations. The scanner stopped rather than attempting to solve or bypass the challenge.
- **Lazada SG:** homepage loaded; zero matching voucher observations; a visible voucher link exceeded the one-page budget, producing `page_limit`. This does not validate extraction on actual voucher/shop pages.

These results validate honest failure/coverage reporting, not successful live voucher collection. The card selectors have been tested on local fixtures only. They may miss real pages with obfuscated markup, image-only offers, delayed content, panels, iframes, or app-only flows. Network resource allowlists may also require maintenance as official hosts change.

## Is the original method optimal?

No. There were no defined coverage measures, basket model, objective function, eligibility rules or optimization step. A fixed sequence of selectors, screenshots, clicks and scrolls cannot prove exhaustive discovery. More AI calls do not supply inaccessible account data or determine checkout rules reliably.

There are two separate problems:

1. **Discover useful offers efficiently.** Measure validated unique offers per scan, extraction precision/recall on labelled pages, coverage by supported surface, latency, failure rate and maintenance cost. Use structured authorised data first when it exists, then DOM extraction. OCR/vision can propose an observation when text is unavailable, but should retain evidence and uncertainty. Claiming needs a separate verified integration and a confirmed post-action state.
2. **Minimize the cost of a fixed intended basket.** Use eligible merchandise totals, shipping and fees, immediate discounts and valid stacking rules. A count of collected coupons is not the objective. Treat later cashback/coins separately unless the user deliberately assigns them a value.

For a known basket `B` and a set of known, eligible vouchers `V`, minimize:

```text
payable(B, combination)
  = merchandise total + shipping + fees - immediate valid discounts
```

Subject to voucher dates and quotas; account/channel/payment restrictions; eligible sellers/items; minimum-spend bases; caps; per-order/per-shop limits; exclusions; stacking conflicts; application order; and any allowed coins balance. Store money as integer cents. Unknown eligibility or stacking must remain unknown, rather than being assumed valid.

For a small candidate set, enumerate valid combinations (including no voucher), calculate the payable amount using versioned rules, and choose the minimum. General subset enumeration is `O(2^n)` before evaluation cost. With established mutually exclusive groups, the search can be reduced to one choice or none per group, with approximately `product(group_size + 1)` combinations. Grouping is valid only when the real rules support it; offers spanning groups and conditional eligibility still need explicit checks.

Branch-and-bound can prune larger searches using sound upper bounds on remaining savings. If splitting orders or selecting alternate sellers is introduced, the problem becomes a larger mixed discrete optimization problem; a constraint solver can help, but only after the rules and matching products are well-defined. A greedy “highest percentage” or “largest face value” choice has no general optimality guarantee.

Example: on an S$80 eligible basket, 20% off capped at S$8 saves S$8; S$10 off with a S$60 minimum saves S$10. Choosing the largest percentage loses S$2. Buying an unwanted item to cross a minimum spend is not automatically a saving and changes the basket objective.

Even an exact solver is optimal **only for the supplied basket, candidates and encoded rules at that moment**. It cannot prove a global optimum across hidden offers. Checkout remains the final validation step.

A basket optimizer is **not implemented in this revision**. The new observation model is an input boundary for one; incomplete web text must not be silently promoted to verified pricing rules.

## Recommended next implementation stages

1. Validate real Shopee/Lazada voucher and shop surfaces only through a permitted access method. Owning an account does not itself authorise automated collection. For initial development, prefer synthetic fixtures and manually entered voucher terms; evaluate platform permission before attaching a real account to automation. Save redacted representative fixtures, including rejection, expiry, exhausted quotas and login states, where permitted. Establish a coverage matrix instead of advertising universal support.
2. Add a supported user-assisted session flow, or an approved partner integration. Keep sessions on the backend with per-user isolation and encrypted persistence before hosting. A phone's installed Shopee/Lazada session cannot simply be reused by a server browser.
3. Add a basket model and reviewed voucher rules: amount/percentage/shipping/reward; minimum-spend basis; cap; seller/SKU scope; start/end time; channel; payment method; claim state; quota; conflicts; application order; source and last-verified time. Show a separate unknown state for missing conditions.
4. Implement the small-basket exact search described above with independent examples for caps, thresholds, ordering and incompatible combinations. Report best verified result and potentially better unverified candidates separately.
5. Add persistence, authentication, account ownership checks, secure session handling, job queues, rate limits, network egress controls, monitoring and retention controls before any multi-user deployment. Test physical Android/iOS devices and a development build.

## Validation record and remaining gaps

### Clarification on testing with a personal Shopee account

Shopee Singapore's Terms of Service, section 3.1, restrict automated monitoring/copying without prior written consent. Section 5.4 provides for account suspension or termination, including for terms violations. Read-only scanning, a small request budget, manual login, or use of your own account do not establish permission or eliminate enforcement risk. No reliable numerical ban probability is available from these sources. [Shopee Singapore Terms of Service](https://help.shopee.sg/portal/4/article/77148).

The previous guest scan did not use the user's account. Its traffic-verification response was an access barrier, not evidence that a user account was banned.

A lower-risk first implementation is a **manual voucher entry mode**: the user browses the official app normally and enters selected voucher terms into WhereBuy, which parses and compares that supplied information without contacting Shopee or holding its login session. A screenshot-import option could later extract user-selected, redacted voucher regions with an explicit review step. Neither feature is implemented yet, and this recommendation is an engineering risk reduction, not a guarantee of platform approval. Screenshots alone can validate visual/text extraction; they cannot validate the DOM selectors or real claiming behavior.

For permitted authenticated browser testing, build a separate local, visible browser session with user-controlled login and a one-page, explicitly triggered observation step. Disable automatic navigation, retries and claiming in this mode; stop on login/verification/access errors; keep session material local and out of fixtures. Review/redact each fixture before saving it, and label page surface, account state, observation time and expected parser result. This guided session flow is not implemented by merely setting `HEADLESS=false`: the current workflow still scans immediately and closes its context at the end.

### Checks performed

- Backend TypeScript build and frontend type check pass.
- Expo web export passes.
- Eleven backend tests cover parser/uncertainty, URL/options/cookie validation, task deduplication/terminal state, API/WS lifecycle, both platform adapters in Chromium demo mode, hidden DOM exclusion, actual stored-session injection and guest overrides, Singapore browser locale/timezone, pre-cancellation, and in-progress browser cleanup.
- One browser smoke test passes at phone width through demo scan → Tasks → History → Settings; desktop layout is also captured. Screenshots are in `backend/test-results/` and ignored by Git.
- Live guest results are recorded above; real authenticated voucher discovery/claiming has not been verified.
- No physical-device, native-app automation, production load, partner API, checkout-pricing or global-coverage validation has been performed.

The app now gives an honest, testable starting point for Singapore support. Its practical next milestone is validated discovery on a clearly defined set of real pages, followed by basket-specific savings calculation.
