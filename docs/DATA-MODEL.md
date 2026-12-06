# 69Shop.in: Firestore data model (S1-04, Derek, 6 Dec 2026)

Implements DECISIONS D4 and D6. **Status: DRAFT.** NOTE (D12, PROPOSED): live project `shop69-1` already holds an earlier platform's `orders`, `products` etc. in the default database; this schema is intended for a NEW named database (e.g. `shop2`), so the names below do not collide. `firestore.rules` and `firestore.indexes.json` at the repo root are NOT referenced by `firebase.json`, so they have **no live effect** and nothing is deployed. Wiring them in needs Derek's approval and Dax (see D3/D6).

## 1. Conventions
- Money: **integer paise** everywhere (Rs 999 = 99900). Seed templates use rupees and the script converts.
- Timestamps: Firestore `Timestamp`. IDs: auto-ID, except brands/products which use a stable slug-like ID.
- Roles: custom claims `role` (`shopper`|`brand`|`admin`) and `brandId` (brand role only), set by a Cloud Function / admin script. Rules read `request.auth.token`, never the `users` doc. After a claim change the user must refresh the ID token.
- Backend (Cloud Functions, Admin SDK) bypasses rules, so order/checkout writes are denied to all clients.

## 2. Collections
**users/{uid}**: email string, name string, role string (mirror of claim, informational), brandId string?, createdAt ts.
**brands/{brandId}**: slug string, name string, story string (<=5000), heroImage string, logo string, status `pending|active|suspended`, ownerUid string, city string, policy map {shipping, returns}, createdAt ts, updatedAt ts.
**brands/{brandId}/private/details** (D10): gstin string? (15 chars), updatedAt ts. Readable and writable only by that brand's owner (claim brandId == id) and admin. Never in the export, never public. More private fields (bank, PAN) may go here later.
**products/{productId}**: brandId string, slug string, name string, description string, category string (leaf slug; `electronics` for all electronics, D13), tags string[]? (electronics filter groups: audio, mobiles-accessories, computing, cameras, smart-home, wearables), price int (paise), mrp int (paise, >= price), images string[] (<=10), variants map[] {sku string, size string, stock int}, status `draft|active`, model3d map? {url, posterUrl}, specs map? (see 2a), warranty map? (see 2a), gstRate number? (see 2a), createdAt ts, updatedAt ts.
**carts/{uid}**: items map[] {productId, sku, qty int}, updatedAt ts. Doc ID = uid.
**checkouts/{id}**: uid string, address map, total int (paise), currency `INR`, razorpayOrderId string, status `created|paid|failed`, createdAt ts. Functions only.
**orders/{orderId}**: checkoutId string, uid string, brandId string, items map[] {productId, sku, name, price int, qty int}, subtotal int, shipping int, total int, status `placed|paid|packed|shipped|delivered|cancelled`, tracking map? {carrier, number}, address map (snapshot), createdAt ts, updatedAt ts.
**featured/home**: productIds string[], brandIds string[]. Admin writes, public read.
**applications/{id}** (Should): brandName, contactName, email, phone, city, note, createdAt. Create by signed-in user, admin reads.

## 2a. Product data for electronics (rev 3, 2026-12-06; D13 applied, some owner questions open)
The catalog launches with Electronics as one category (docs/CATEGORIES.md; Advanced Gadgets deferred). New optional fields on `products/{productId}`; fashion products leave them empty. All additive, so no migration, and `validProduct` in firestore.rules needs no change now (type checks to be added in sprint 2).
- **`specs`** map<string, string|number|bool>: free key-value specs shown in a spec table and as Product JSON-LD `additionalProperty`. Examples: `{ "Battery": "5000 mAh", "Bluetooth": "5.3", "Weight (g)": 48, "Water resistance": "IP67" }`. Max about 40 keys, key <= 40 chars, value <= 200 chars. Recommended keys per category live in `data/categories.json` so the brand form can prompt for them.
- **`warranty`** map: `{ months int (0 = none), type "brand"|"seller"|"none", provider string, termsUrl string?, claimContact string? }`. Shown on the product page; required for electronics categories, enforced by admin review, not rules.
- **`gstRate`** number: percent as a number (0, 3, 5, 12, 18, 28), per product, since electronics and apparel differ; default stays unset until the owner settles the GST model (D10, D13 item 4: open CA risk). Never hardcode rates; derive from HSN and have the CA confirm current rates. Add `hsn` string? alongside. Prices remain GST-inclusive display unless the owner decides otherwise. Orders should snapshot `gstRate` per item once invoicing is built.
- **Compliance (BIS / WPC / e-waste):** see docs/COMPLIANCE-ELECTRONICS.md. Store proof, not just a flag: `compliance` map? `{ bis string?, wpc string?, eprAuthorised bool?, verified bool, verifiedBy string?, verifiedAt ts?, notes string? }` (never invent numbers; a product needing BIS/WPC cannot go `active` until `verified`) (BIS registration, wireless approval for radio devices, e-waste/battery rules). Kept admin-readable; public page may show a badge only after admin verification. Could be moved to a private subdoc if brands consider it sensitive.
- **Returns policy:** brand-level `policy.returns` exists; electronics need a per-product override `returnPolicy` map? `{ windowDays int, type "return"|"replace-only"|"none", conditions string }` (sealed-box, DOA, no returns on opened hygiene items).
- Identification: `gtin`/`model` string? and `mpn` for Product JSON-LD and dedupe. Used only if brands supply them.
- Variants for electronics are colour/storage/RAM: generalise `variants[]` to `{sku, size?, attrs map?, stock}` (e.g. `attrs: {colour, storage}`) so non-size options fit. Open: do this now or only when the first electronics brand is confirmed.

**Open owner questions (mark for answer):** (1) ANSWERED (D13): the brand is warranty-responsible; 69Shop routes claims. (2) GST rate and invoicing (OPEN, needs CA, D13 item 4). (3) BIS/WPC: brand supplies, admin verifies (D13; lawyer to confirm). (4) electronics returns policy (replace-only? DOA window?). (5) are refurbished/open-box items allowed? (6) shipping insurance or serial-number capture for high-value items?

## 3. Brand to orders split
1. Client calls a Function to start checkout; Function reads the cart, **re-reads current prices from `products`**, computes total, creates `checkouts/{id}` and a Razorpay order.
2. Razorpay webhook (signature verified) marks the checkout paid, groups `items` by `brandId`, and in one batch writes **one `orders` doc per brand** (items snapshot name and price, per-brand subtotal and shipping), and decrements variant stock in a transaction.
3. Buyer sees all orders where `uid == me` (grouped by `checkoutId`). Each brand sees only orders where `brandId == its brandId` and may set `packed`/`shipped` plus `tracking`. Admin sees all. Refunds and cancellations are done by admin/Function.

## 4. What the pre-render build reads (D3)
`scripts/export-catalog.mjs` (Admin SDK, run by the owner/Dax before a build) writes `data/catalog.json` containing: `brands` where `status == active` (slug, name, story, heroImage, logo, city; **no gstin, ownerUid, policy-private fields**), `products` where `status == active` and their brand is active (slug, name, description, category, price, mrp, images, variants without live stock, model3d), and `featured/home`. `scripts/build.mjs` turns that into static HTML and `sitemap.xml`. It never reads users, carts, checkouts or orders. Live price and stock are re-read by the client from Firestore.

## 5. Indexes
Defined in `firestore.indexes.json`: products (status+createdAt; status+category+price; brandId+status+updatedAt), brands (status+name), orders (uid+createdAt; brandId+status+createdAt; checkoutId+brandId). Single-field indexes are automatic.

## 6. Rule test cases (Tess, Firestore emulator, `@firebase/rules-unit-testing`)
Actors: anon, shopperA, shopperB, brandX (brandId=x), brandY, admin. Fixtures: brand x active, brand y active, brand z pending; products px1 (x, active), px2 (x, draft), py1 (y, active); order o1 (uid=shopperA, brandId=x, status paid).

| # | Actor | Action | Expect |
|---|---|---|---|
| 1 | anon | read active brand x | ALLOW |
| 2 | anon | read pending brand z | DENY |
| 3 | anon | read active product px1 | ALLOW |
| 4 | anon | read draft product px2 | DENY |
| 5 | brandX | read own draft px2 | ALLOW |
| 6 | brandY | read brand X's draft px2 | DENY |
| 7 | brandX | update px1 price to a valid int | ALLOW |
| 8 | brandX | update py1 (other brand) | DENY |
| 9 | brandX | update px1 setting brandId to y | DENY |
| 10 | brandX | create product with price 99.5 (float) or negative | DENY |
| 11 | brandX | create product with mrp < price | DENY |
| 12 | shopperA | create product | DENY |
| 13 | shopperA | create users/A with role shopper | ALLOW |
| 14 | shopperA | create users/A with role admin | DENY |
| 15 | shopperA | update users/A role to admin | DENY |
| 16 | shopperA | update users/A name | ALLOW |
| 17 | shopperA | read users/B | DENY |
| 18 | admin | read users/B, update users/B | ALLOW |
| 19 | shopperA | read/write carts/A | ALLOW |
| 20 | shopperA | read carts/B | DENY |
| 21 | shopperA | write cart with 51 items | DENY |
| 22 | shopperA | read order o1 | ALLOW |
| 23 | shopperB | read order o1 | DENY |
| 24 | brandX | read order o1 | ALLOW |
| 25 | brandY | read order o1 | DENY |
| 26 | admin | read order o1 | ALLOW |
| 27 | shopperA | create order or update order o1 | DENY |
| 28 | brandX | update o1 status paid to shipped plus tracking | ALLOW |
| 29 | brandX | update o1 status to delivered, or change total/items | DENY |
| 30 | brandY | update o1 status | DENY |
| 31 | admin | client write to checkouts or orders create | DENY (only Admin SDK) |
| 32 | shopperA | read own checkout, not another's | ALLOW / DENY |
| 33 | anon | read featured/home | ALLOW |
| 34 | brandX | write featured/home | DENY |
| 35 | brandX | update own brand story | ALLOW |
| 36 | brandX | update own brand status to active, or ownerUid | DENY |
| 37 | anon | read/write any unlisted collection | DENY |
| 38 | admin | create product for any brand, update brand status | ALLOW |
| 39 | anon | read brands/x/private/details | DENY |
| 40 | shopperA | read brands/x/private/details | DENY |
| 41 | brandY | read brands/x/private/details | DENY |
| 42 | brandX | read and write own brands/x/private/details (gstin 15-char string) | ALLOW |
| 43 | brandX | write private/details with extra fields or gstin not 15 chars | DENY |
| 44 | admin | read and write brands/x/private/details | ALLOW |
| 45 | brandX | update public brand doc adding a `gstin` field | DENY |

## 7. Known gaps / owner decisions
- DONE (D10): GSTIN moved to `brands/{id}/private/details`; public brand doc no longer allows a `gstin` field. Owner to supply GST details later.
- Brand role with a **suspended** brand can still write by claim; the Function that suspends should also clear the `brandId` claim.
- Stock is validated as client-writable by the owning brand; buyer decrement happens in Functions.
- Storage rules (brand uploads to `brands/{brandId}/`, images <= 2 MB) are still to write.
