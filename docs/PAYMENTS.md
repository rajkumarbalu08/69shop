# Payments backend (Priya, 2026-12-06)

Status: tested pure logic + thin Functions wrappers. NOT deployed, NOT run against Firestore (any database) or real Razorpay. Everything targets named database `shop2` only (`functions/src/db.js` throws for any other id). No keys exist in the repo; secret NAMES only: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (owner sets later via Firebase secrets).

## Files
`functions/index.js` (wrappers: `createCheckoutFn` callable, `razorpayWebhook` HTTPS) | `src/db.js` (shop2 guard, Admin SDK adapter) | `src/pricing.js` (integer paise, shipping, totals) | `src/checkout.js` | `src/webhook.js` | `src/split.js` | `src/signature.js` | `src/gateway.fake.js` | `test/payments.test.js`.
Run: copy `functions/` to /tmp, `node --test test/` (no install needed for tests; they only use node built-ins). Result: 11 tests, 11 pass.

## Flow
1. createCheckout: reads only productId/sku/qty from the client; re-reads product, variant stock, brand status; rejects non-active, refurbished/open-box (condition/tags), unverified electronics, inactive brand, bad qty (non-integer, <1, >10), >50 lines. Totals in paise, shipping per brand. Writes `checkouts/{id}` with a line snapshot, creates the gateway order (amount = server total).
2. Webhook: HMAC-SHA256 on raw body, constant-time compare, hex format check, empty secret rejected. One transaction: dedupe on `webhookEvents/{event id}` (falls back to body hash), checkout must be `created`, amount and currency must equal the checkout, stock checked and decremented (never below 0), one `orders/{checkoutId}_{brandId}` per brand (deterministic ids, so replays cannot duplicate). `payment.failed` only moves `created` to `failed`.
3. Last-unit race: no reservation at checkout. Both can pay; the second capture finds stock 0, writes no order, sets checkout `needs_refund` and calls `gateway.refund` (then `refunded`). Test covers this.

## Assumptions needing owner/Derek
- Flat shipping fee is a PLACEHOLDER (Rs 99, `DEFAULT_SHIPPING_FLAT_PAISE`); no docs state the amount. Free when a brand's subtotal is above Rs 999 (strictly greater), applied per brand because each brand ships separately. Confirm per-brand vs per-cart.
- Extra checkout statuses beyond DATA-MODEL (`created|paid|failed`): `review`, `needs_refund`, `refunded`. New collection `webhookEvents` (Functions only; default-deny in rules covers it). Update DATA-MODEL if accepted.
- Order status written as `paid`. Max qty per line 10 (assumption).
- GST/invoice not handled (owner/CA pending).

## firestore.rules review vs DATA-MODEL (NOT changed; no clear bug fixed)
1. HIGH: a brand can update any field of its own product (`validProduct` only checks name/price/mrp/status/images/variants), so it can set `compliance.verified = true`, `gstRate`, or set `status: active` itself. COMPLIANCE-ELECTRONICS needs admin-only verification. Fix: on brand update require `compliance`/`gstRate` unchanged (and on create absent), and for electronics block `active` unless admin.
2. MED: variant `stock` is not validated (negative, float or missing allowed); price/qty guards exist in Functions but the rules should require `stock is int && >= 0`, `sku is string`.
3. MED: no rule against `condition: refurbished` / open-box; checkout rejects them, but listing still shows them. Add enum or reject in rules/admin review.
4. MED: suspended brand can still update products/orders by claim (already in DATA-MODEL s7); product update does not re-check brand status (create does).
5. LOW: brand order update does not validate `tracking` shape and cannot correct it after `shipped` (status must be paid/packed).
6. LOW: brand update requires `story` present in the written doc (`story.size()` errors if missing, so denies); partial updates that omit story fail.
7. LOW: helper `role()` unused. RULES-TESTS.md says 38 cases, DATA-MODEL lists 45; no tests for items 1-3 exist.
8. Brand-set price changes while a checkout is open are fine: the snapshot in `checkouts.lines` is what the paid order uses.

## Threat model (summary)
Forged webhook: signature. Replay: event-id record + checkout state + deterministic order ids. Tampered price: never read from client; amount re-verified against checkout in webhook. Double submit: each call makes a new checkout (a stray unpaid one is harmless; add expiry cleanup later). Last unit: above. Role escalation: rules, see gaps 1-4.

## Not verified
Firestore emulator, Admin SDK adapter (`makeStore`) against a real/emulated Firestore, firebase-functions wrapper loading (only `node --check` on index.js), real Razorpay payload shapes/headers (`x-razorpay-event-id`, `rawBody` availability) and refund API, retries/timeouts, order emails, rules tests for the gaps above.
