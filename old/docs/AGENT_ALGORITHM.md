# WhereBuy browser agent and basket optimizer

Implemented 1 October 2026. This is the current product direction and supersedes the earlier manual-import proposal in the initial review.

## Execution model

The browser workflow below controls a browser on the backend computer. A separate [experimental Android collector](ANDROID_PROTOTYPE.md) now attempts a fixed sequence in the installed Shopee app; its observations remain on the phone. Neither workflow needs a generative-model API key.

```mermaid
flowchart LR
  A[Observe current page] --> B{Login / verification / access barrier?}
  B -->|Yes| C[Stop: needs attention]
  B -->|No| D[Read voucher cards and identities]
  D --> E{One unambiguous supported claim?}
  E -->|Yes, claim mode| F[Mark attempt; click once]
  F --> G[Observe same voucher again]
  G -->|Explicit owned state| H[Record confirmed claim and evidence]
  G -->|Explicit rejection| I[Record failed / unavailable]
  G -->|Missing / ambiguous result| C
  H --> A
  I --> A
  E -->|No| J[Open supported voucher panel / scroll / follow voucher link]
  J -->|Within budget| A
  J -->|Finished or budget reached| K[Evaluate basket combinations]
```

Each card observation is associated with a fresh DOM marker. Immediately before acting, the agent has a current card/label observation; it never executes a batch of old screenshot coordinates. After every action it re-observes. The attempt set persists for the whole task, including repeated scroll passes.

Supported claim controls are accessible buttons named exactly Claim/Collect, optionally followed by “now” or “voucher”. “Redeem”, purchases, coin spending, arbitrary AI instructions, and generic confirmation buttons are not part of the action set. Read-only discovery remains available by switching automatic claiming off. Limited, exact-label voucher panel buttons can be opened in either mode.

## Claim correctness

States: `discovered`, `claiming`, `claimed`, `already_claimed`, `unavailable`, `claim_failed`, `claim_unknown`.

Confirmation requires an explicit Claimed/Collected/Saved/Already claimed/Already collected control on the same identified card. The observation time, original label, resulting label and card evidence are recorded. Disabled claim controls, a disappearing card, “Use now”, or a generic success toast are not sufficient. If the outcome cannot be established after bounded observation, the agent records `claim_unknown`, stops the task with `claim_uncertain`, and does not retry.

This deliberately undercounts success on layouts where a generic toast is the only feedback. Supporting those layouts requires a platform-specific, voucher-correlated success check. A confirmed claim does not establish checkout eligibility.

Identity prefers a visible card's platform voucher ID and otherwise uses normalized terms, scoped to the source page and platform. Identical ambiguous identities are not clicked. Cross-page aliases and term changes without a stable ID are not globally deduplicated. Selectors and success signals still require validation on actual authenticated platform pages.

Bounds: 20 browser actions by default, maximum 30; 3 pages and 3 scrolls by default, maximum 5 pages and 8 scrolls; a 90-second task deadline; 2 simultaneous tasks. Panel actions consume the same action budget. Claims stop on login/verification/access errors. No checkout/payment action is offered; known transaction URL paths are blocked as an additional guard, not a universal transaction classifier.

## Basket search

`backend/src/services/basketOptimizer.ts` validates a basket and up to 18 complete pricing rules, then exhaustively includes/excludes candidates in their explicitly specified application order. It always considers using no vouchers. The selected result minimizes merchandise remaining + shipping remaining + fees.

The rule model covers:

- Fixed discounts, percentages in basis points, caps and shipping discounts.
- Original versus remaining spend for minimums and discount bases.
- Seller and item scope, quantity, account eligibility, availability/quota, claim requirement, channel, payment method and timezone-aware validity windows.
- Exclusive groups, explicit conflicts, and **mutual** stacking permission. Missing rules are never treated as permission to stack.
- Unique application-order numbers. The platform order is an input, not something the solver invents.

Money is integer SGD cents. Percentage discounts round down to cents. Merchandise discounts are allocated proportionally using largest-remainder rounding, with basket order resolving ties. Intermediate allocation products use BigInt. This allocation convention and application order must be validated against a platform before real rules are marked verified. Shipping is capped by actual shipping cost; fees are not discounted. Seller-scoped shipping is rejected because the current basket model has one shipping total.

The search is exponential in candidate count (`O(2^n)` before basket evaluation cost), with a hard limit of 18. Invalid combinations are pruned; there is no silent approximation. This is appropriate for a small known basket. Larger candidate pools need explicit filtering/partitioning or another solver rather than quietly dropping offers.

The result states `optimal_for_supplied_rules` and `checkoutVerified: false`. This is not a guarantee of the cheapest price across the platform, competing sellers, future promotions, or hidden offers. Cashback, coin valuations, basket splitting, product matching/search, and automated checkout validation are not implemented.

## Live data versus fixture data

The browser automatically discovers and attempts supported voucher claims. However, visible card text often omits account restrictions, eligible SKUs, stacking rules and price allocation conventions. Those live observations are **not automatically promoted into complete verified pricing rules**. A task basket calculation lists them as `pricing_rules_incomplete` and does not invent savings.

The demo has three explicit fictional rules attached only when the observation source is `demo`. The demo performs actual DOM clicks, verifies the resulting states, and prices the resulting claimed set:

```text
Merchandise                 S$80.00
Shipping                     S$3.00
Shop voucher                -S$5.00
Platform voucher: 10% of 75  -S$7.50
Shipping voucher            -S$3.00
Calculated payable          S$67.50
```

For integrations with complete reviewed rules, `POST /api/optimize` accepts `{ basket, rules }`. Types and runtime validation are in `basketOptimizer.ts`; realistic examples and counterexamples are in `backend/tests/optimizer.test.ts`. The `verified` flag is an assertion by that integration/caller, not independent confirmation by Shopee/Lazada. A live pricing adapter still needs validated source data before the app can show verified checkout savings automatically.

## Local account connection

Settings → Open Shopee/Lazada sign-in opens a separate visible browser on the **backend computer**. The user logs in there, then presses Save session in WhereBuy. The backend retains matching-domain cookies and local storage in memory, closes the sign-in browser and reuses the saved state for later tasks. The window expires after five minutes. Clear session deletes the saved state and closes a matching sign-in window. Restarting the backend clears all sessions.

No password field is read by WhereBuy, no credentials are returned in API/WS responses, and no session data is written to fixtures. Saving requires a matching platform page, no detected login/password screen, and platform cookies. These checks do not prove authentication: valid login is still established by the platform during subsequent use. Session cookies/local storage can be insufficient for some device-bound login flows; such flows remain unsupported.

This remains a trusted, single-user local backend, without production authentication or account isolation. The sign-in flow does not make automated use risk-free or provide platform permission. The previously observed Shopee guest traffic barrier is still relevant; no bypass is implemented.

## Testing and limits of evidence

Run the backend tests for claim verification, rerenders, duplicate identities, action budgets, failure/verification states, cancellation, sessions, and optimization counterexamples. Build the frontend, then run `npm run test:web` in the backend for the complete demo flow at phone width. It verifies three confirmed claims, the S$67.50 result, history updates and working Settings; screenshots go to `backend/test-results/`.

No personal account was used for development tests. The new live claim/sign-in flow has not been verified against an authenticated Shopee/Lazada account. Demo success establishes the algorithm's fixture behavior, not live site compatibility or native mobile-app automation.
