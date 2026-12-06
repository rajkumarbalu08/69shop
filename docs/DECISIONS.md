# 69Shop.in: Decision log (Derek)

Format: ID, date, decision, reason. Owner-gated items are marked OWNER.

## D1 (6 Dec 2026) Hybrid design is the direction
Swiss Grid base + Atelier editorial surfaces + 3D Showroom as a bounded exception. Chosen by owner. Supersedes the Not-Enough-clone wording in PROJECT.md for design (Diana to follow this file).

## D2 (6 Dec 2026) Architecture: static ES-module app, Firebase Hosting + Auth + Firestore, no bundler
- Vanilla ES modules in `src/`, copied to `dist/` by `scripts/build.mjs`. Firebase JS SDK loaded as ES modules from a pinned CDN (gstatic `firebasejs/<exact version>`), no node_modules in the repo.
- Cloud Functions (Node) are needed only for: payment order creation, payment webhook verification, role claims, split-order creation. Functions live outside the repo's disk budget concern (deployed from CI-less CLI; if disk blocks `npm i`, use /tmp as with other projects). Keep functions to 4-5 small files.
- Money-critical logic never runs in the browser.

## D3 (6 Dec 2026) SEO: build-time pre-rendered pages, not a hash router
Hash routes are not crawlable. Decision: `scripts/build.mjs` (plain Node, no deps) reads a catalog snapshot `data/catalog.json` and emits static HTML:
- `/`, `/brands/`, `/brands/<slug>/`, `/p/<brand>/<product-slug>/`, `/c/<category>/`, static pages, blog posts, `sitemap.xml`.
- Each page contains full server-rendered content (title, h1, price, description, images, JSON-LD, canonical, OG). JS then hydrates the interactive parts (cart, live stock/price from Firestore).
- Catalog snapshot is exported from Firestore by a script (`scripts/export-catalog.mjs`, Admin SDK) before each build. Brand edits go live on next build/deploy; live price and stock are re-read from Firestore on the client. Acceptable at 40-80 products; at launch the admin runs "export + deploy" via Dax.
- Interactive, non-indexable pages (`/cart`, `/checkout`, `/account`, `/brand-admin`, `/admin`) use one HTML shell each with small client-side logic; `noindex`.
- Firebase Hosting config: `cleanUrls`, `trailingSlash: true`, long cache for hashed assets, short for HTML. (Needs Derek approval to touch firebase.json; this is the approval in principle, Dax to apply.)
- Rejected: client-side history router plus prerender service (extra infra), Hash router (SEO fail), Next/Astro (needs node_modules, disk).

## D4 (6 Dec 2026) Data model (Firestore)
```
users/{uid}            {email, name, role: "shopper"|"brand"|"admin", brandId?, createdAt}
                       role is ALSO a custom claim set by a Function (rules read the claim, not the doc)
brands/{brandId}       {slug, name, story, heroImage, logo, status: "pending"|"active"|"suspended", ownerUid, gstin?, city, createdAt}
products/{productId}   {brandId, slug, name, description, category, price(paise int), mrp, images[], variants[{sku,size,stock}],
                        status: "draft"|"active", model3d?{url, posterUrl}, createdAt, updatedAt}
carts/{uid}            {items[{productId, sku, qty}], updatedAt}      (owner only)
checkouts/{id}         {uid, address, total, razorpayOrderId, status}   (written by Function)
orders/{orderId}       {checkoutId, uid, brandId, items[{productId,sku,name,price,qty}], subtotal, shipping, status:
                        "placed"|"paid"|"packed"|"shipped"|"delivered"|"cancelled", tracking?, address, createdAt}
featured/home          {productIds[], brandIds[]}                     (admin writes)
applications/{id}      brand onboarding requests
```
Rules of the model: money as integer paise; one checkout produces one `orders` doc per brand (split in the payment-webhook Function); order items copy price and name (snapshot); products are never deleted when ordered, only set to draft.

## D5 (6 Dec 2026) 3D delivery: bounded, lazy, optional
- Only on a `/showroom/` entry page and on at most 3-5 hero product pages (a "View in 3D" toggle, not default).
- three.js pinned `0.160.x` ES module + `GLTFLoader` from jsdelivr (exact version), loaded via dynamic `import()` only after: viewport >= 1024px, `prefers-reduced-motion` not set, `navigator.deviceMemory` >= 4 (if available), no `saveData`, and user intent (IntersectionObserver or click). No three.js bytes on any other page.
- Budget: <= 1.5 MB per GLB (Draco/meshopt + KTX2/WebP textures; Draco decoder from the same pinned CDN), <= 5 models total, poster image (<= 80 KB WebP) shown immediately, model fades in. Frame cap 30 fps on battery/slow; pause when off-screen or tab hidden.
- Fallback: poster image + normal gallery on mobile, low-power, load error or timeout (5 s). 3D is never required to buy.
- Mobile Lighthouse score must be measured with 3D disabled; showroom page is excluded from the CWV gate but must not block LCP (poster as LCP element).
- Cut line: first Should to drop.

## D6 (6 Dec 2026) Firestore security-rule principles
1. Default deny; every collection explicitly listed.
2. Role from custom claims (`request.auth.token.role`, `.brandId`), never from a client-writable doc field.
3. Public read only for `brands` (status active) and `products` (status active). Drafts readable by owning brand and admin.
4. Brands write only their own products (`resource.brandId == token.brandId`), cannot change `brandId`, `status` to active on own brand, or `role`. Price/stock validated by type and range.
5. Orders, checkouts and payment state: client create/update is denied. Only Functions (Admin SDK) create orders. Shopper reads own (`uid == auth.uid`); brand reads own (`brandId == token.brandId`); brand may update only `status` among {packed, shipped} and `tracking` via allowed-field `affectedKeys()` check; admin reads all.
6. Users can create their own `users/{uid}` as shopper only; role changes via Function/admin only.
7. Carts: owner only. Size limits on arrays/strings.
8. No client trust of totals: the Function recomputes totals from Firestore prices.
9. Rules unit-tested with the emulator by Tess before 19 Dec; Storage rules mirror (brand uploads only to `brands/{brandId}/`, image types, <= 2 MB).
10. App Check (reCAPTCHA) enabled on Firestore before launch; secrets (Razorpay key) only in Function config.

## D7 (6 Dec 2026) How the three design languages coexist
One token set, three surface "modes" selected by a `data-surface` attribute on `<body>`/section. Rule: a page has exactly one dominant surface; mixing happens only at section boundaries with a hard cut.

| Surface | Used on | Look |
|---|---|---|
| `swiss` (default, 80% of the site) | landing, listing, product, cart, checkout, account, dashboards, search, static pages | 12-col grid, hairlines, giant numerals, system/grotesk type, hard-cut transitions, fast |
| `atelier` | brand pages, brand directory header, about, blog, landing "editorial" band | cream background, serif italic headlines, slow image reveals (CSS, 600-900 ms, once) |
| `showroom` | /showroom/ and 3D toggle only | dark stage, same grid chrome around the canvas |

Shared tokens (identical across surfaces): one red accent (`--accent`), spacing scale (4/8/16/24/48/96), grid/gutter, hairline width, focus ring, button shapes (square corners), the numeral style, motion durations (`--t-fast` 120ms, `--t-slow` 700ms), z-index scale. Only these swap per surface: `--bg`, `--fg`, `--font-display`, `--reveal-duration`. Rules: red accent never changes; cream and black are the only two grounds; no third typeface per surface (Swiss: grotesk + mono; Atelier adds one serif italic); transactional screens (cart, checkout, dashboards) are always `swiss`; no Atelier animation on interactive controls. Diana owns the token file `src/css/tokens.css` and a one-page surface guide.

## D8 (6 Dec 2026) Payments and shipping built last, behind adapters
Single `payments` and `shipping` module interface so the storefront and orders work with a "test gateway" until 16 Dec. Razorpay (test then live keys) via Function; flat-rate shipping with brand-entered tracking by default. Live keys only after owner approval.

## Top 8 risks to 23 Dec

| # | Risk | Mitigation |
|---|---|---|
| 1 | Payment gateway KYC/activation (Razorpay needs business docs, can take days) | Owner starts KYC now; build in test mode; fallback COD + manual UPI/enquiry mode |
| 2 | No brands/products/images by ~12 Dec | Owner supplies 5-8 brands and assets by 10 Dec; Derek seeds 2 demo brands marked "sample" for QA only; do not launch under 5 real brands without owner OK |
| 3 | Scope creep from the 3-design hybrid + 3D | 3D is Should and first cut; token-based surfaces; Diana limited to 6 page templates |
| 4 | Payments + shipping squeezed into 16-19 Dec | Adapters from day 1; test-mode e2e by 19 Dec; fallback modes defined (D8) |
| 5 | SEO regressions from client-only rendering | D3 pre-render; Sofia checks rendered HTML with curl, not a browser |
| 6 | Tiny disk (/home ~140MB) breaks tooling (Firebase CLI, functions deps, assets) | Work in /tmp for npm installs; no node_modules in repo; compress images to WebP; GLBs not committed if large (upload to Hosting at deploy) |
| 7 | Security/trust: multi-role marketplace with money | Rules principles D6, emulator tests, Functions-only order writes, Tess pass 2 includes abuse cases |
| 8 | Legal/compliance (GST, seller agreements, privacy, returns policy, no CI due to GitHub billing lock) | Owner supplies legal text by 14 Dec; manual deploys by Dax with a checklist; GST invoices manual at launch |

## Questions the owner must answer (needed by 8 Dec unless noted)
1. Which brands (5-8 minimum) are confirmed, and who supplies product data, images and brand stories? Deadline 10 Dec.
2. Payments: is a Razorpay (or other) account with KYC complete or started? Is COD required at launch?
3. Shipping: Shiprocket-style aggregator, or flat rate with brands shipping themselves? Who pays for shipping, and any free-shipping threshold?
4. Commission model and settlement: percentage per brand, and manual payouts at launch acceptable?
5. Returns/refund policy and GST position (who invoices: marketplace or brand)? Legal text supplier and date.
6. Is the 3D Showroom a launch must or a first-to-cut extra? Which 3-5 products have usable 3D models (GLB) and who makes them?
7. Brand onboarding: invite-only (admin creates brand accounts) for launch? (Recommended yes.)
8. Domain/email: is 69shop.in DNS under owner control, and which sender address for order emails?
9. Authority to touch `firebase.json` for clean URLs/cache headers (D3), and OK to use Cloud Functions (requires Firebase Blaze plan, billing enabled)?

## D9 (2026-12-06) Owner decisions: invite-only, light-only, categories
- OWNER: brand sign-up is **invite-only**. Admin creates brands and brand accounts; the public "become a brand" form (applications) stays optional/Should and only collects interest.
- OWNER: site is **light-only for launch**. No dark mode, no `prefers-color-scheme` switching. Diana: cream ground for Swiss/Atelier surfaces; the 3D `showroom` dark stage in DESIGN-TOKENS is a bounded exception inside the canvas area only, OWNER to confirm it is acceptable.
- OWNER wants to review a category list: see docs/CATEGORIES.md (PENDING owner approval; slugs become public URLs, so lock before seeding products).

## D10 (2026-12-06) GST: details later, GSTIN moved to a private subdocument
Owner will supply GST details later (who invoices, rates, brand GSTINs). Meanwhile `gstin` leaves the public brand doc and lives in `brands/{brandId}/private/details`, readable/writable only by that brand's owner and admin. Updated: DATA-MODEL.md (schema, tests 39-45), firestore.rules (new match block; `gstin` removed from brand-editable fields), seed template (`private` object). Seed script must write `private` to the subdoc. Still open: GST invoicing model, invoice numbering, tax-inclusive display (needed before live payments).

## D11 (2026-12-06) OWNER approved firebase.json change and Blaze plan (Cloud Functions)
Owner approved; the owner must upgrade to Blaze in the Firebase console themselves (billing required; set a budget alert). **firebase.json is NOT edited yet.** Planned for sprint 2, applied by Dax after Derek sign-off:
- `hosting.cleanUrls: true` (already) plus `trailingSlash: true` (D3 canonical `/p/brand/slug/`).
- `hosting.headers`: HTML `no-cache` / short max-age (e.g. 300); hashed assets and images `public, max-age=31536000, immutable`; security headers (X-Content-Type-Options, Referrer-Policy, frame protection).
- `hosting.rewrites`/redirects: one shell each for `/cart`, `/checkout`, `/account`, `/brand-admin`, `/admin`; `/api/**` to Functions where needed; a real 404 page.
- `functions`: source dir (kept outside repo disk budget, Node runtime) for checkout, Razorpay webhook, role claims, split orders.
- `firestore`: `rules` -> `firestore.rules`, `indexes` -> `firestore.indexes.json`.
Why: SEO URLs and caching (D3), money logic server-side (D2, D8), rules and indexes only take effect when wired in.
**WARNING:** deploying `firestore.rules` to the live project replaces the rules currently serving existing customer data; a strict default-deny set can lock out or break existing collections and users. Before any rules deploy: (1) export and back up the CURRENT live rules (`firebase firestore:rules` / console copy, saved to a dated file outside the repo); (2) inventory existing collections and who reads them; (3) pass all emulator cases in DATA-MODEL.md plus cases for existing live data; (4) deploy to a staging/preview first if possible; (5) Derek and owner explicit go before live. Rollback = re-deploy the backed-up rules.

## D12 (2026-12-06) Use a NEW NAMED Firestore database (e.g. `shop2`) in project shop69-1. Status: PROPOSED, owner to confirm
**Fact:** the live project `shop69-1` already contains data, rules and indexes from an earlier platform in the `(default)` database: `orders`, `products`, `transactions`, `sellerVerification`, `withdrawals`, `reviews`, `returnRequests`, `notifications` and about 20 more collections. Our schema (DATA-MODEL.md) reuses `orders` and `products` with a different shape; sharing one database would collide on documents, rules and indexes.

**Proposal:** create a named database `shop2` (Blaze already enabled, D11) in the same project. The new shop has its own rules and indexes there. The `(default)` database, its data, rules and indexes are left untouched.

**firebase.json (planned sprint-2 change, NOT edited now; Dax applies after Derek sign-off):** convert `firestore` to an array:
`"firestore": [ { "database": "shop2", "rules": "firestore.rules", "indexes": "firestore.indexes.json" } ]`. Do not add a `(default)` entry, so `firebase deploy` never overwrites the old rules/indexes. Create the database first (`firebase firestore:databases:create shop2 --location <same region as needed>`; location is permanent, choose `asia-south1` (Mumbai) unless the owner says otherwise). Deploy only with `--only firestore:shop2`.

**Client SDK:** `import { getFirestore } from 'firebase/firestore'; const db = getFirestore(app, 'shop2');`. Admin SDK / Functions: `getFirestore(app, 'shop2')` (firebase-admin v11.10+/v12). Emulator and rule tests: run against the named database id in `firebase.json` emulator config. The export script must also target `shop2`.

**Pros**
- No collision of `orders`/`products`, and no risk of breaking existing customers' rules or data (answers the D11 WARNING).
- Clean rules, indexes and data model; independent deploys and rollback; can be deleted/reset without touching old data.
- Same project means one Auth, one billing, one Hosting; no new project to set up.

**Cons**
- Named databases are billed and quota-ed separately in the same project; slightly more setup (create, region fixed forever).
- Every SDK call, script, function and emulator test must pass `'shop2'`; forgetting it silently hits `(default)`.
- Rules, indexes, backups/exports are per database; Cloud Functions Firestore triggers must specify the database.
- Cross-database queries/joins are not possible; any shared data must be copied.
- Old platform's Cloud Functions/rules may still run on the project; need to inventory them so they do not clash with our Functions names or Auth claims.

**Alternative rejected for now:** a brand new Firebase project (cleanest isolation, but new Auth users, new billing and DNS/hosting changes) or prefixed collection names in `(default)` (still shares rules and risks collisions). Owner can pick these instead.

**Migration question for existing customers/accounts (owner must answer):**
- **Firebase Auth users are project-wide and shared across databases.** Existing customers of the old platform could sign in to the new shop with the same accounts, and our rules treat any signed-in user as `shopper`. Custom claims (`role`, `brandId`) are also project-wide: check the old platform does not already use a `role` claim (an old `admin` or `seller` claim could grant unintended rights in our rules).
- Do the owners want old customers to carry over (order history, addresses)? Default: NO, the new shop starts fresh; old data stays in `(default)`.
- Is the earlier platform still live and serving customers? If yes, its sign-in and email templates share the same Auth settings and authorised domains.
- Sellers in `sellerVerification`: do any of them become brands here? If so, admin creates new brand accounts (invite-only, D9).
- Need an inventory of existing Auth users, claims and live rules (backup first, see D11 steps 1-2) before any deploy.

**Updated D11 deploy rule:** with D12 accepted, rules/index deploys target only `firestore:shop2`; the WARNING about replacing live rules then applies only if the owner rejects D12.

**Owner to confirm:** accept `shop2`? database id name and region? is the old platform still live, and should old users/data carry over?

## D13 (2026-12-06) Owner decisions: launch categories, electronics, warranty, invoicing, BIS/WPC
1. **Launch categories are exactly five:** Clothing, Footwear, Beauty and Grooming, Home and Living, Electronics. `beauty-grooming` and `home-living` are re-promoted from the later list.
2. **Electronics is ONE merged category** (`/c/electronics/`). The six former groups (audio, mobiles-accessories, computing, cameras, smart-home, wearables) are filters/tags only, not URLs; duplicate leaves removed. The separate "Advanced Gadgets" top-level is dropped from launch (moved to later list); smartwatches and fitness bands sit under electronics. Jewellery, bags-accessories, stationery, food stay on the later list unless a brand needs them. URL scheme, the >= 3-product rule and the launch-first recommendation updated in docs/CATEGORIES.md (rev 3). Supersedes the rev 2 taxonomy in D9's review item.
3. **Electronics warranty claims are the BRAND's responsibility.** 69Shop displays warranty terms and routes claims to the brand. `warranty.type` is `brand` for electronics.
4. **OPEN COMPLIANCE RISK, needs a Chartered Accountant before any invoicing is built.** Owner says 69Shop will issue invoices. In a marketplace the supplier brand normally issues the tax invoice and the e-commerce operator collects TCS. If 69Shop issues invoices it is implicitly supplier-of-record/reseller, which means a different GST registration, liability and stock model (69Shop would buy and hold or be principal on the sale). CA must confirm the model first (D10 stays open). GST rate is stored **per product** (`gstRate`, derived from HSN code) and GST rates changed in 2025, so the CA must confirm current rates; **do not hardcode rates** anywhere in code. Snapshot `gstRate` and HSN per order item once invoicing is built.
5. **BIS/WPC:** owner asked for an explanation; written in docs/COMPLIANCE-ELECTRONICS.md with a proposed process (brand supplies numbers at onboarding, admin verifies on public portals, number shown on product page, product cannot go active without it where applicable). Owner should confirm current rules with a lawyer.

**Owner to confirm / open:** CA opinion on invoicing model and GST rates; lawyer review of BIS/WPC; electronics returns policy; brands per category.
