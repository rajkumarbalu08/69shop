# 69Shop.in SEO Plan (S1-13, Sofia, 6 Dec 2026)

Status: DRAFT for Derek's review. Implements DECISIONS D3 (pre-rendered static pages). Nothing here is deployed. Domain: `https://69shop.in` (apex, https). Currency INR, locale `en-IN`.

## 0. Items needing a decision
1. **URL conflict with D3.** D3 lists `/brands/<slug>/` and `/p/<brand>/<product-slug>/`. This plan uses `/b/<slug>/` for brands, `/p/<slug>/` for products, plus a `/brands/` directory page. Reason: shorter, one slug level, and the product slug carries the brand, so there is no second path segment to keep in sync. Derek to confirm and update D3.
2. Product `slug` must be **globally unique** and **brand-prefixed** (for example `nordwear-linen-shirt`). The export script must fail the build on duplicates. Slugs never change after launch; if they must, add a 301 in `firebase.json` (Dax applies).
3. `firebase.json` needs `trailingSlash: true` (D3 approval in principle) plus headers and redirects (section 1.3, 4.3). Dax applies after Derek's OK.
4. Owner: confirm legal entity name, support email, phone, registered address and social profile URLs for Organization JSON-LD (placeholders marked `TODO-OWNER`).

## 1. URL structure

### 1.1 Map
| Page | URL | Indexable | Notes |
|---|---|---|---|
| Home | `/` | yes | |
| Brand directory | `/brands/` | yes | all active brands |
| Brand | `/b/<brand-slug>/` | yes | slug from `brands.slug` |
| Category index | `/c/` | yes (optional) | list of categories; skip if only 4-6 categories |
| Category | `/c/<category-slug>/` | yes | slug from `products.category`, lowercase, hyphens |
| Product | `/p/<product-slug>/` | yes | active product with active brand only |
| Blog index | `/journal/` | yes | |
| Blog post | `/journal/<post-slug>/` | yes | |
| Showroom (Should) | `/showroom/` | yes, low priority | poster image as LCP |
| About, Contact | `/about/`, `/contact/` | yes | |
| Shipping and returns | `/shipping-returns/` | yes | |
| Privacy | `/privacy/` | yes | |
| Terms | `/terms/` | yes | |
| Seller terms | `/seller-terms/` | yes | |
| Search results (if built) | `/search/` | **noindex** | client-side, see 1.5 |
| Cart, Checkout, Account, Brand dashboard, Admin | `/cart/`, `/checkout/`, `/account/`, `/brand-admin/`, `/admin/` | **noindex** | app shells, not in sitemap |
| 404 | `/404.html` | noindex | Firebase serves it with status 404 |

Slug rules: lowercase ASCII `a-z0-9-`, no stop-word stripping, max 60 chars, transliterate accents, no dates in slugs. Redirect any removed brand/product/post (see 1.4).

### 1.2 Canonical rules
- Every indexable page has one `<link rel="canonical" href="https://69shop.in/<path>/">`: absolute, https, apex host, lowercase, **with trailing slash**, no query string, no fragment.
- Canonical is self-referencing, built by the build script from the page's own path (never from `location`).
- Parameters (`?sort=`, `?brand=`, `?price=`, `?utm_*`, `?page=`) never appear in canonical; the canonical points to the clean path.
- A product has exactly one URL (`/p/<slug>/`); it is never reachable under a category or brand path. Variants (size) are not separate URLs.
- `www.69shop.in` must 301 to `https://69shop.in` (Dax: domain setup in Firebase Hosting, add `www` as redirect to apex). Also redirect `http` to `https` (Firebase does this automatically for custom domains).
- `*.web.app`, `*.firebaseapp.com` and preview channel URLs: **every page gets `<meta name="robots" content="noindex">` and no sitemap when the build runs with `SITE_ENV != live`**, so previews cannot leak into the index. Build flag must be an env var, not a code edit. On live builds canonical still points to `69shop.in`, which also neutralises `*.web.app` duplicates.

### 1.3 Trailing slash and cleanUrls on Firebase Hosting
- `cleanUrls: true` drops `.html` (`/about.html` 301 to `/about`) and serves `about.html` at `/about`.
- `trailingSlash: true` (D3) makes Hosting 301 `/about` to `/about/` and serve `about/index.html` (and `about.html` as a fallback). Requires `trailingSlash` key set explicitly; with it unset Hosting does not redirect either way, which would create duplicate URLs.
- **Build output format: directory style** `dist/b/<slug>/index.html`, `dist/p/<slug>/index.html`, and so on. Do not emit `p/<slug>.html` files.
- Rules for all internal links, sitemap, canonical, OG URLs, JSON-LD `url`/`@id`: always the trailing-slash form. Files (`/sitemap.xml`, `/robots.txt`, images, `.js`, `.css`) have no trailing slash; Hosting does not add one to paths with a file extension.
- Expected behaviour to be verified by Tess/Sofia with `curl -sI` on the preview: `/p/x` returns 301 to `/p/x/`; `/p/x/index.html` should 301 to `/p/x/` (cleanUrls does this); unknown path returns 404 with the 404 page.
- Do not use Hosting `rewrites` to a single `index.html` for content pages (soft 404s). Only the app shells (`/cart/`, `/checkout/`, `/account/`, `/brand-admin/`, `/admin/`) are real files each; no catch-all rewrite.

### 1.4 Removed or changed content
- Product becomes `draft`: the page is not generated next build; add to a `redirects.json` that the build converts to Hosting redirects: 301 to the brand page (`/b/<brand>/`) if the brand stays, else to the category. Out-of-stock but active products **stay live** with `OutOfStock` availability (section 3.5).
- Brand `suspended`: its brand and product pages are removed and 301 to `/brands/` (or return 410 if legal). The build script lists these in a `dist/_redirects-report.txt` for Dax.
- Hosting redirect cap is generous but not unlimited; keep redirects in a generated block, not hand-edited.

### 1.5 Pagination, filters, sort, search
- Launch catalog is 40-80 products: **no pagination**. Category and brand pages render all products in the static HTML (fits in one page; cap 48 per page; if a category exceeds 48, add `/c/<slug>/page/2/` style paths, each self-canonical, with `rel` prev/next not needed by Google; first page title stays clean, later pages add " - Page 2").
- Filters (brand, price, size) and sort run **client-side on the pre-rendered grid** and change only the query string via `history.replaceState`. These URLs are never linked in the HTML, never in the sitemap, canonical points to the clean path. We do not Disallow `/*?*` (so Google can see the canonical); rely on canonical instead.
- Internal search page `/search/` is `noindex,follow`; query strings never linked.
- No faceted combination pages at launch (for example "Nike running shoes under 3000"). Revisit after Search Console shows demand: promote only combos with proven impressions into real static pages (`/c/<category>/` plus brand landing content).
- Internal linking minimum: home links to all categories and featured brands; every product links to brand and category; every brand links to its products and categories; every blog post links to at least 2 catalog pages (Blake); footer links to legal pages.
- Breadcrumb HTML mirrors JSON-LD: Product = Home > Category > Product (category is the primary; the brand is shown as a link in the title block, not in the crumb).

## 2. Meta templates

Limits: title <= 60 characters (about 580 px; hard cap 65), description 120-155 characters (hard cap 160). The build script must **truncate at a word boundary** and log a warning for any page exceeding limits or missing a value. Brand suffix is ` | 69Shop` (9 chars); drop the suffix first when the title is too long. Use plain hyphen or pipe, no emoji. `{brand}`, `{name}` and so on come from `catalog.json`; escape HTML.

| Page | Title template | Description template |
|---|---|---|
| Home | `69Shop.in: Brands-Only Marketplace for India` (45) | `Shop verified Indian and global brands in one curated marketplace. No individual sellers, no knock-offs. Secure checkout, delivery across India.` (about 145) |
| Brand directory | `All Brands | 69Shop` | `Browse {n} verified brands on 69Shop.in, from {firstThreeBrandNames} and more. Every seller is checked before listing.` |
| Brand | `{brand}: Official Store in India | 69Shop` | First 120 chars of brand story trimmed to a sentence, then ` Shop {n} products from {brand} on 69Shop.in.`; fallback: `Shop {n} products from {brand}, a verified brand on 69Shop.in. Free tracking, delivery across India.` |
| Category index | `Shop by Category | 69Shop` | `Browse {categoryList} from verified brands on 69Shop.in.` |
| Category | `{Category} from Verified Brands | 69Shop` (e.g. "Sneakers from Verified Brands") | `Shop {n} {category} from {brandA}, {brandB} and more. Prices from Rs {minPrice}. Verified brands, delivery across India.` |
| Product | `{name} by {brand} | 69Shop` (drop ` | 69Shop` if over 60) | `Buy {name} by {brand} for Rs {price}{ (MRP Rs {mrp}, {pct}% off)}. {first sentence of description, trimmed}. Delivery across India.` |
| Blog index | `Journal: Guides and Stories | 69Shop` | `Buying guides, brand stories and style notes from the 69Shop journal.` |
| Blog post | `{post title} | 69Shop Journal` (post title <= 50 chars) | Hand-written per post by Blake, 120-155 chars, includes the target keyword. Required front-matter field `metaDescription`; build fails if empty. |
| About | `About 69Shop: Curated Brands, India` | `69Shop.in is a brands-only marketplace for India. Learn how we verify brands and what we stand for.` |
| Contact | `Contact 69Shop | Support` | `Questions about an order, a brand or selling on 69Shop? Contact the team by email.` |
| Shipping and returns | `Shipping and Returns | 69Shop` | `Delivery times, charges and the returns process for orders on 69Shop.in.` |
| Privacy / Terms / Seller terms | `Privacy Policy | 69Shop`, `Terms of Use | 69Shop`, `Seller Terms | 69Shop` | One factual sentence each, <= 155 chars. |
| Showroom | `3D Showroom | 69Shop` | `Explore featured products in 3D on 69Shop.in. Works best on desktop.` |
| Noindex shells | `Cart | 69Shop`, `Checkout | 69Shop`, `Account | 69Shop` | none required |

Open Graph and Twitter (all indexable pages):
- `og:type` = `website` (home and lists), `product` is not used by Facebook any more for rich display, so use `og:type=website` for products and `article` for blog posts (plus `article:published_time`).
- `og:title`, `og:description` same as title and description; `og:url` = canonical; `og:site_name` = `69Shop`; `og:locale` = `en_IN`.
- `og:image`: absolute URL, 1200x630 JPEG/WebP under 300 KB. Product = first product image cropped to 1200x630 (build generates or uses a pre-made `og` image field; if none, brand hero); brand = hero image; blog = post cover; others = `/assets/og-default.jpg` (Diana to supply). Always include `og:image:alt`.
- `twitter:card` = `summary_large_image`.
- Also: `<html lang="en-IN">`, `<meta name="viewport">`, `<meta name="theme-color" content="#0B0B0B">`, one `<h1>` per page matching the main keyword (product: product name; brand: brand name; category: category name), images with descriptive `alt`.
- Product price shown in meta description must equal the JSON-LD price (same source, `price/100` paise to rupees). Format `Rs 1,499` (Indian grouping optional; avoid the rupee glyph in titles for font safety).

## 3. JSON-LD

Rules for all blocks: emitted by the build script as `<script type="application/ld+json">` in `<head>` or end of `<body>`, **server-rendered, never injected by JS**; one block per entity (or one `@graph`); values must match the visible page text; no HTML in strings; `JSON.stringify` then replace `<` with `<`. `@id` format `https://69shop.in/#organization` and similar. Placeholders in `{braces}` come from `catalog.json`; `TODO-OWNER` need owner input. Validate with Rich Results Test and Schema.org validator (Tess/Sofia checklist, section 9).

### 3.1 Organization (home page only, plus referenced by @id elsewhere)
```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://69shop.in/#organization",
  "name": "69Shop",
  "legalName": "TODO-OWNER",
  "url": "https://69shop.in/",
  "logo": { "@type": "ImageObject", "url": "https://69shop.in/assets/logo.png", "width": 512, "height": 512 },
  "description": "A curated, brands-only marketplace for India.",
  "email": "TODO-OWNER",
  "contactPoint": [{
    "@type": "ContactPoint",
    "contactType": "customer support",
    "email": "TODO-OWNER",
    "areaServed": "IN",
    "availableLanguage": ["en"]
  }],
  "sameAs": ["TODO-OWNER social profile URLs, omit key if none"]
}
```
Logo must be a crawlable square image at least 112x112 px (Diana: provide 512x512 PNG; the current `assets/logo.png` to be checked).

### 3.2 WebSite + SearchAction (home page only)
Include only when a working site search exists (Should item). Until then, emit WebSite without `potentialAction`.
```json
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://69shop.in/#website",
  "url": "https://69shop.in/",
  "name": "69Shop",
  "inLanguage": "en-IN",
  "publisher": { "@id": "https://69shop.in/#organization" },
  "potentialAction": {
    "@type": "SearchAction",
    "target": { "@type": "EntryPoint", "urlTemplate": "https://69shop.in/search/?q={search_term_string}" },
    "query-input": "required name=search_term_string"
  }
}
```
The `/search/?q=` page must read `q` on the client and show results (it is noindex).

### 3.3 BreadcrumbList (every page except home)
Product example; others follow the same shape (`position` 1 = Home). Last item is the current page and has `name` and `item`.
```json
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://69shop.in/" },
    { "@type": "ListItem", "position": 2, "name": "{Category}", "item": "https://69shop.in/c/{categorySlug}/" },
    { "@type": "ListItem", "position": 3, "name": "{productName}", "item": "https://69shop.in/p/{slug}/" }
  ]
}
```
Brand page: Home > Brands (`/brands/`) > {brand}. Category: Home > {Category}. Blog post: Home > Journal (`/journal/`) > {title}. Legal: Home > {page}.

### 3.4 Brand (brand page; also an Organization subtype)
Use `Brand` for the product link and a fuller `Organization` entity on the brand page, as Google has no rich result for Brand but uses it for entity understanding.
```json
{
  "@context": "https://schema.org",
  "@type": "Brand",
  "@id": "https://69shop.in/b/{brandSlug}/#brand",
  "name": "{brandName}",
  "url": "https://69shop.in/b/{brandSlug}/",
  "logo": "{absoluteLogoUrl}",
  "image": "{absoluteHeroImageUrl}",
  "description": "{story trimmed to 300 chars, plain text}"
}
```
Also add on the brand page a `CollectionPage` is optional; skip. Do **not** put `gstin`, owner or private fields in any JSON-LD (export script already excludes them).

### 3.5 Product + Offer (product page)
One Product, one Offer per product if all variants share a price; if variants have different prices use `AggregateOffer` with `lowPrice`/`highPrice` and `offerCount`. Default below: variants priced the same (data model has one `price` per product).
```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "@id": "https://69shop.in/p/{slug}/#product",
  "name": "{name}",
  "description": "{description, plain text, <= 5000 chars}",
  "image": ["{absoluteImageUrl1}", "{absoluteImageUrl2}"],
  "sku": "{first variant sku or productId}",
  "category": "{Category}",
  "brand": { "@type": "Brand", "@id": "https://69shop.in/b/{brandSlug}/#brand", "name": "{brandName}" },
  "url": "https://69shop.in/p/{slug}/",
  "offers": {
    "@type": "Offer",
    "url": "https://69shop.in/p/{slug}/",
    "priceCurrency": "INR",
    "price": "{price/100 as decimal string, e.g. 1499.00}",
    "priceValidUntil": "{build date + 1 year, YYYY-MM-DD}",
    "itemCondition": "https://schema.org/NewCondition",
    "availability": "https://schema.org/InStock",
    "seller": { "@type": "Organization", "name": "{brandName}" },
    "shippingDetails": {
      "@type": "OfferShippingDetails",
      "shippingDestination": { "@type": "DefinedRegion", "addressCountry": "IN" },
      "shippingRate": { "@type": "MonetaryAmount", "value": "{flat rate or 0}", "currency": "INR" }
    },
    "hasMerchantReturnPolicy": {
      "@type": "MerchantReturnPolicy",
      "applicableCountry": "IN",
      "returnPolicyCategory": "TODO-OWNER (owner decision on returns; omit this block until decided)"
    }
  }
}
```
Rules:
- Price in INR as a string with no thousands separator; `price` = current selling price, never MRP. If `mrp > price` the visible strike-through price is fine but is not marked up (do not add `priceSpecification` strike-through unless validated).
- `availability`: `InStock` if any variant stock > 0 in the snapshot, else `OutOfStock`. Snapshot has no live stock (DATA-MODEL 4), so the build needs a **coarse `inStock` boolean** per product in `catalog.json` (export-catalog adds it: any variant stock > 0). Client JS may update the visible state live; the JSON-LD reflects the snapshot, and the daily rebuild keeps it close. Use `PreOrder` only if the owner enables pre-order.
- No `aggregateRating` or `review` (reviews are Could, and fake or unverified ratings violate Google policy). Add only when real moderated reviews exist.
- `shippingDetails` and `hasMerchantReturnPolicy` are emitted only after the owner decides shipping/returns (owner questions 3 and 5); they are needed for Merchant Center free listings. Until then omit them rather than guess.
- `gtin`/`mpn`: add `gtin13` or `mpn` when the brand supplies it (new optional product field `gtin`, `mpn`); Merchant Center prefers them. Brand data template to ask for it (Derek).

### 3.6 Article (blog post)
```json
{
  "@context": "https://schema.org",
  "@type": "Article",
  "@id": "https://69shop.in/journal/{slug}/#article",
  "mainEntityOfPage": { "@type": "WebPage", "@id": "https://69shop.in/journal/{slug}/" },
  "headline": "{post title, <= 110 chars}",
  "description": "{metaDescription}",
  "image": ["{absoluteCoverUrl}"],
  "datePublished": "{ISO 8601 with +05:30, e.g. 2026-12-20T09:00:00+05:30}",
  "dateModified": "{ISO 8601}",
  "author": { "@type": "Person", "name": "{author name}", "url": "https://69shop.in/about/" },
  "publisher": { "@id": "https://69shop.in/#organization" },
  "inLanguage": "en-IN"
}
```
If no named author, use `"author": { "@type": "Organization", "name": "69Shop", "url": "https://69shop.in/" }`. Blog front-matter must supply: `title`, `slug`, `metaDescription`, `cover`, `coverAlt`, `datePublished`, `dateModified`, `author`, `targetKeyword`, `linksTo[]`.

### 3.7 Others
- Category and brand listing pages: add `ItemList` (optional, phase 2): `itemListElement` with `ListItem` position + product url. Not required for launch.
- Blog index: none beyond BreadcrumbList. Legal and static pages: BreadcrumbList only. Contact page may reuse `ContactPoint` through the Organization `@id`.
- No FAQ schema (restricted for most sites since 2023), no `Review`, no `LocalBusiness` (no physical store).

## 4. sitemap.xml and robots.txt

### 4.1 sitemap.xml
- Generated by `scripts/build.mjs` into `dist/sitemap.xml`. Single file (<50,000 URLs, <50 MB), UTF-8, namespace `http://www.sitemaps.org/schemas/sitemap/0.9`.
- Contains **only** indexable, canonical, 200-status URLs, absolute with trailing slash. Exclude cart/checkout/account/admin/search/404, redirected URLs, drafts, suspended brands.
- `<lastmod>`: ISO date (`YYYY-MM-DD`) from the real content change date (`updatedAt` for products, brand `updatedAt`, post `dateModified`); for pages with no known date use the build's git commit date. Never stamp every URL with "today". Omit `changefreq` and `priority` (ignored by Google).
- Optional image extension (`xmlns:image`) for product images: phase 2.
- If posts or products ever exceed 5,000 URLs, split into `sitemap-products.xml`, `sitemap-blog.xml` and a `sitemap.xml` index.
- Included at launch: `/`, `/brands/`, each `/b/`, `/c/` (and `/c/` if emitted), each `/p/`, `/journal/` and posts, About, Contact, Shipping and returns, Privacy, Terms, Seller terms, `/showroom/` if shipped.
- Order: home, static, categories, brands, products, journal.

### 4.2 robots.txt (live build)
Final content is the block under the notes below.

Notes:
- Do **not** Disallow CSS, JS, images or `/assets/` (Google needs them to render).
- **robots.txt blocks crawling, it does not remove from the index.** The shells therefore also carry `<meta name="robots" content="noindex, nofollow">`. But a noindex tag is only seen if the page is crawlable. Choice: for the five app shells use **noindex meta and do not list in robots.txt Disallow**, OR keep Disallow and accept that a stray external link could show a URL-only result. Recommendation: keep `noindex` meta on all shells, and keep `Disallow` only for `/admin/` and `/brand-admin/` (nobody links to those) while leaving `/cart/`, `/checkout/`, `/account/`, `/search/` crawlable so the noindex is read. Final robots.txt therefore:
```
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /brand-admin/

Sitemap: https://69shop.in/sitemap.xml
```
  plus the `noindex, nofollow` meta on cart, checkout, account, brand-admin, admin; and `noindex, follow` on `/search/` and 404. Alternatively send `X-Robots-Tag: noindex` via Hosting headers for these paths (belt and braces, Dax).
- Preview and non-live builds: robots.txt is `User-agent: *` / `Disallow: /` and no sitemap, plus the per-page noindex (1.2).
- `robots.txt` must return 200, `text/plain`, at the root.

### 4.3 Hosting headers (Dax applies)
- `/**/*.html` and `/` : `Cache-Control: public, max-age=300, s-maxage=600` (HTML short, matches D3).
- Hashed assets `/assets/**`, `/css/**`: `public, max-age=31536000, immutable` (needs content-hashed filenames: see 9).
- `/sitemap.xml`, `/robots.txt`: `max-age=3600`.
- `/cart/**`, `/checkout/**`, `/account/**`, `/admin/**`, `/brand-admin/**`: add `X-Robots-Tag: noindex, nofollow`.
- Security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) are Dax/Derek's call; no SEO impact.

## 5. Core Web Vitals plan
Targets at the 75th percentile on mobile (field data): LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1. Lab gate on preview (Lighthouse mobile, throttled): LCP <= 2.5 s, TBT <= 200 ms, CLS <= 0.05, Performance >= 90 on home, a category, a brand, a product (3D disabled per D5). Field data will not exist until a few weeks after launch; lab is the launch gate.

**Pre-rendered HTML advantages to keep:** content is in the first HTML response, so LCP does not wait for JS. Keep JS non-blocking.

### 5.1 LCP
- LCP element per page type: home = hero image or the big heading (prefer text-based LCP: Anton display type, so font load matters); category = first row product image; brand = hero image; product = first gallery image; showroom = **poster image** (D5), never the canvas.
- LCP image: real `<img>` tag (not CSS background), `fetchpriority="high"`, `loading="eager"`, `width`/`height` set, `srcset` + `sizes`, WebP (AVIF optional), <= 80 KB poster (D5), <= 120 KB hero at 1x mobile. Preload in `<head>`: `<link rel="preload" as="image" href="..." imagesrcset="..." imagesizes="..." fetchpriority="high">` emitted by the build for the known LCP image on each page type.
- All other images `loading="lazy"` and `decoding="async"`, never lazy-load the first visible image(s) (first 2 on mobile grids).
- Critical CSS inline (< 14 KB) per page type; the rest loaded without blocking (`media="print" onload` pattern or `preload`). No render-blocking third-party CSS beyond fonts.
- Fonts (Anton, Courier Prime, Caveat from Google Fonts currently on the Coming Soon page): self-host subset WOFF2 for launch (removes two connections and the CSS round-trip); `font-display: swap` plus `<link rel="preload" as="font" type="font/woff2" crossorigin>` for the 1-2 faces used above the fold only; size-adjusted fallback (`size-adjust`, `ascent-override`) to limit shift. Caveat only on pages that use it. If self-hosting is not done, keep `preconnect` to both Google domains.
- Server: Hosting CDN, HTML short cache, assets immutable, Brotli is automatic. Keep HTML < 60 KB gzip on listing pages.

### 5.2 INP
- Hydration is small vanilla ES modules; split per page type; load cart/Firebase SDK modules with dynamic `import()` after first paint (`requestIdleCallback` or on first interaction); do not initialise Firebase Auth/Firestore before LCP.
- Firestore live price and stock fetch: after `load`, one batched read for the visible products, update text in place without reflow.
- GSAP + Lenis (from the Not Enough direction, if used by Diana): only on landing, defer, off on `prefers-reduced-motion`, no scroll-jacking on listing/product/cart/checkout. Avoid long tasks > 50 ms; filter/sort over the 80-product grid must run in one frame batch (toggle `hidden`, do not rebuild the DOM).
- Event handlers passive where possible; no layout reads in scroll handlers.

### 5.3 CLS
- Every image and video has width/height or `aspect-ratio`; grids reserve card space.
- Price and stock live updates replace text of the same size; no banner injected above content; cookie/consent bars, if any, are fixed overlays, not in flow.
- Font swap handled with metric overrides (5.1). Skeleton elements fixed height for the live-stock line.

### 5.4 3D showroom (lazy, D5)
- No three.js, GLB, or Draco bytes on any page except `/showroom/` and at most 3-5 hero product pages, and only after the D5 gates (>= 1024 px, no reduced motion, memory >= 4, no saveData, user intent).
- Poster image is the LCP element: inline `<img fetchpriority="high">` with fixed `aspect-ratio`; the canvas container has the same dimensions as the poster so the swap causes zero shift; crossfade the canvas over the poster, never replace layout.
- `import()` the engine **after `load` plus idle**, never in the head, no `modulepreload` for three.js. Models loaded on intersection or click. 5 s timeout then stay on poster.
- Measurement: Lighthouse mobile on `/showroom/` should show poster LCP <= 2.5 s with the 3D module blocked; run a second desktop pass with 3D enabled and record TBT/INP (informational, excluded from the gate per D5).
- Showroom page `<h1>` plus a text list of the featured products with links (crawlable content; the canvas has no SEO value).

### 5.5 Measurement and gates
- Before each preview sign-off: Sofia/Tess run Lighthouse CLI mobile (4x CPU slowdown, simulated 4G) on 5 URLs: `/`, one category, one brand, one product, `/journal/<post>/`. Record in `docs/seo/PERF-LOG.md` (later task; not created now).
- Add `web-vitals` library (pinned version, ~2 KB) sending LCP/INP/CLS to Google Analytics 4 or Firebase Performance after launch (owner choice; see consent below).
- Weekly after launch: Search Console Core Web Vitals report and CrUX (PageSpeed Insights origin view) once data appears.
- Privacy: if analytics cookies are used, show consent according to the owner's legal text; this has no effect on the SEO tags.

## 6. Owner setup checklist (Search Console, Merchant Center, Bing)
Owner needs the Google account that will own the property (a shared company account, not a personal one), DNS access for 69shop.in, and a business email. Do these steps in order. Items marked LIVE need the live domain pointing at the real site.

### 6.1 Google Search Console (do now, 10 minutes)
1. Go to search.google.com/search-console and sign in.
2. Add property, choose **Domain** type, enter `69shop.in`. Copy the TXT record shown.
3. Add the TXT record in the DNS provider for 69shop.in (owner or Dax). Wait, then click Verify. (Domain property covers http/https and all subdomains; no HTML file needed.)
4. Add the second user: Settings > Users and permissions > Add user (Dax or the SEO person, Full).
5. LIVE (launch day, 23 Dec): Sitemaps > submit `sitemap.xml`. Status must be "Success" and the discovered count must match the sitemap count.
6. LIVE: URL Inspection on `/`, one category, one brand, one product: "Request indexing". Confirm "User-declared canonical" equals "Google-selected canonical".
7. Weekly: Pages (indexing) report for "Duplicate", "Crawled - not indexed", "Excluded by noindex" (the shells must show here), Core Web Vitals, Enhancements (Products, Breadcrumbs, Merchant listings).
8. Link GA4 (if used) to Search Console.

### 6.2 Google Merchant Center (free listings first, ads optional)
Owner prerequisites (these block approval): legal business name and address, GST number, a working support email/phone on the site, published Shipping and returns, Privacy, Terms and Contact pages, HTTPS, product prices match the landing page, checkout works.
1. merchants.google.com > create account for India, business name matching the site, country India, time zone IST.
2. Business info: add the website `https://69shop.in`, **verify and claim** the URL (reuse the Search Console Domain verification: Business info > Website > Verify).
3. Shipping and returns settings: flat-rate or free-shipping rules as the owner decides, delivery time estimate, return policy URL `https://69shop.in/shipping-returns/`. (Same data as the JSON-LD in 3.5.)
4. Tax: India GST info as per Merchant Center prompts (prices are GST-inclusive; owner to confirm).
5. Turn on **free product listings** in Growth > Manage programs.
6. Products feed: first choice **automatic data collection from structured data** (Merchant Center crawls the Product JSON-LD in 3.5; needs `price`, `availability`, `image`, `brand`, `gtin`/`mpn` or "identifier_exists no" handling). Fallback: a feed file. Optional Sofia task: add `scripts/export-feed.mjs` that writes a Google Shopping TSV from `catalog.json` into `dist/feeds/google-merchant.tsv` (needs `id`, `title`, `description`, `link`, `image_link`, `price` e.g. `1499.00 INR`, `availability`, `brand`, `condition`, plus `gtin` or `identifier_exists`).
7. LIVE: wait for product review (3-5 working days is typical; no guarantee). Fix Diagnostics issues (price mismatch, missing GTIN, missing shipping).
8. Link Merchant Center to Search Console. Paid Shopping ads (Google Ads) are out of scope for launch.
Brand risk: because 69Shop sells **other brands' products**, Merchant Center may ask for proof the marketplace is authorised; keep a letter or email from each brand, and use the brand's own product titles.

### 6.3 Bing Webmaster Tools
1. bing.com/webmasters, sign in (or **Import from Google Search Console**, which copies the property and sitemap with one click, easiest).
2. Otherwise add site `https://69shop.in` and verify by DNS CNAME (value given by Bing) or an XML file Dax places in `dist/BingSiteAuth.xml`.
3. LIVE: submit `https://69shop.in/sitemap.xml`.
4. Turn on **IndexNow** (Bing, Yandex and others): generate a key, host `https://69shop.in/<key>.txt` (build copies a file named by an env var), and ping `https://api.indexnow.org/indexnow` after each deploy with changed URLs. Phase 2; not a launch blocker.
5. Optional: Bing Merchant Center is not needed (Microsoft Shopping uses Google feed import); skip at launch.

### 6.4 Other accounts worth setting up
- Google Business Profile: not applicable (no physical store).
- Brand social profiles (Instagram, X, LinkedIn, Pinterest): same name `69Shop`, link back to the site; add URLs to `sameAs` (3.1).
- Product images need real `alt` text and clear filenames; brands must supply them (add to BRAND-DATA-TEMPLATE, Derek).

## 7. Keyword research starter (ESTIMATES, NEED TOOL VALIDATION)

**Important:** the table below is a **hypothesis list based on common Indian shopping search patterns and my judgement. It contains no search volumes, no difficulty scores and no ranking guarantees.** Every entry must be validated with a tool before it drives content: Google Keyword Planner (free with a Google Ads account), Google Search Console (after launch), Google Trends (India, 12 months), Ahrefs/Semrush (paid), or Ubersuggest. The categories and brands are placeholders because the launch brand list is not final (owner question 1); replace `{brand}` and `{category}` with real values when known.

Competitive context to weigh: Amazon.in, Flipkart, Myntra, Ajio, Nykaa, Tata CLiQ and each brand's own site will dominate head terms ("buy shoes online"). A new domain is unlikely to rank for head terms in the first months. Realistic strategy: (a) brand + "official store" or "online India" long tails, (b) "brands-only/verified/authentic" trust angle, (c) buying guides in the journal with internal links, (d) branded queries for 69Shop itself.

| # | Keyword pattern (to validate) | Intent | Target page | Priority | Validation needed |
|---|---|---|---|---|---|
| 1 | `69shop` / `69shop.in` | navigational (brand) | `/` | high | check GSC after launch; also check name collisions and spelling variants (69 shop, sixty nine shop) |
| 2 | `brands only marketplace India` / `verified brands online shopping India` | informational / commercial | `/` and `/about/` | medium | Keyword Planner; likely low volume, high fit |
| 3 | `authentic branded products online India` / `original brand products online shopping` | commercial | `/` , `/brands/` | medium | trust angle, competitive; check SERP |
| 4 | `{brand} official store India` / `{brand} online India` | navigational-commercial | `/b/{brand}/` | high (one per brand) | volume per brand varies widely; check Keyword Planner and whether the brand's own site is in position 1 (it will be; aim for a place on page 1-2 via marketplace terms) |
| 5 | `{brand} {product type}` e.g. `{brand} sneakers`, `{brand} backpack` | transactional | `/b/{brand}/` or `/c/{category}/` | high | compare with product page opportunities |
| 6 | `{brand} {product name} price in India` | transactional | `/p/{slug}/` | high | use exact product names; include "price" and "buy" naturally in the description |
| 7 | `buy {category} online India` (e.g. `buy sneakers online India`) | transactional | `/c/{category}/` | medium (head, hard) | expect strong competition; check SERP for feasibility |
| 8 | `best {category} brands in India` | commercial investigation | journal post + `/c/{category}/` | high | strong blog candidate; Blake to write |
| 9 | `{category} under {price}` e.g. `{category} under 2000` | transactional | `/c/{category}/` (client filter, not separate page at launch) and a journal post | medium | check demand by price band in Keyword Planner |
| 10 | `how to choose {product type}` / `{product type} buying guide` | informational | journal post linking to category | medium | informational traffic converts poorly; use to earn links and feed internal links |
| 11 | `{brand A} vs {brand B}` | commercial investigation | journal post | low-medium | only for brands with real search interest |
| 12 | `{category} gift ideas India` / `Diwali gifts` / `wedding gifts` | seasonal commercial | journal post, category page | seasonal | Google Trends; launch is 23 Dec so New Year/Republic Day/Valentine's/Holi are next peaks |
| 13 | `size guide {product type}` | informational | product page section or journal | low | add size chart content to product pages |
| 14 | `is {brand} original` / `{brand} authentic or fake` | informational (trust) | brand page FAQ section (no FAQ schema), journal | low-medium | risky wording; only if factual |
| 15 | `{brand} sale` / `{brand} offers` / `discount` | transactional | brand page | defer | only if the brand allows discounts; do not promise |
| 16 | `{city} {category} brands` | local-commercial | later landing pages | defer | not at launch |

Process (Sofia + Blake, 8-12 Dec, after the brand list is known):
1. Replace placeholders with the real 5-8 brands and categories.
2. Pull candidate volumes and difficulty from the tools above; record source, date and country (India) in a sheet `docs/seo/KEYWORDS.csv` (to be created at that point; columns: keyword, intent, target URL, volume source, volume value, difficulty, SERP notes, status).
3. One primary keyword per URL; no two pages target the same primary term.
4. Blog: each of the launch posts gets a `targetKeyword`, links to at least 2 catalog pages, and a catalog page links back where natural (Blake).
5. Re-run after 4 weeks with real Search Console queries; that data beats any estimate.

## 8. The current Coming Soon page (until 23 Dec)
Current `dist/index.html` is on live: title `69Shop.in · Coming 23 December`, description `69Shop.in is a curated, brands-only marketplace for India. Launching 23 December 2026.`
Recommendation:
- **Index it.** Do not noindex. Reason: the domain needs a crawlable, 200 status home page now so Google discovers the domain and reads the brand name; the same URL `/` becomes the real home page on launch day, so the signals carry over. Noindexing and flipping later wastes days of recrawl.
- Title: `69Shop.in: Brands-Only Marketplace for India, Coming 23 Dec` is 56 chars. Keep the middle dot out (use a colon). Suggested final: `69Shop.in: Brands-Only Marketplace, Launching 23 Dec 2026` (58).
- Description (<= 155): `69Shop.in is a curated, brands-only marketplace for India. Verified brands, delivery across India. Launching 23 December 2026.` (about 127)
- Add: `<link rel="canonical" href="https://69shop.in/">`, `og:url`, `og:type=website`, `og:image` (absolute 1200x630; needs Diana asset, otherwise omit), `twitter:card`, `<html lang="en-IN">`.
- Make sure the page returns HTTP 200 (not 503) so it is indexable. A 503 plus `Retry-After` is the "pause" signal, but it would stop the domain being indexed at all; we want the domain known.
- Add a visible `<h1>` and a sentence of text in the HTML (not only in images or canvas) so there is indexable content. Check current page (the Coming Soon uses large display type; confirm it is real text).
- Add an optional email sign-up or notify link only if the owner wants it (needs privacy page; out of scope here).
- Submit Search Console now (6.1 steps 1-4); submit a minimal sitemap on the day listing only `/`. Do **not** put a `sitemap.xml` listing future pages live early.
- No robots.txt blocking (an absent file is fine; a 200 robots.txt with the final live content is better). Do not Disallow `/`.
- Keep Coming Soon on live (rule 1). Changes to this page are made by a small edit to `src/index.html` through Derek/Dax and previewed first; Sofia only proposes the text.
- Staging/preview channel pages get noindex (1.2), so they never compete with the live domain.
- On launch day (Dax): deploy new `dist/`, then run the 6.1 LIVE steps, then 301 checks (www to apex), then request indexing for key URLs.

## 9. Hand-offs: what Derek's build script (`scripts/build.mjs`) must output

### 9.1 Hard requirements (blockers; Sofia verifies with `curl`)
1. **Directory-style static HTML per URL** with full server-rendered content: `dist/index.html`, `dist/brands/index.html`, `dist/b/<slug>/index.html`, `dist/c/<slug>/index.html`, `dist/p/<slug>/index.html`, `dist/journal/index.html`, `dist/journal/<slug>/index.html`, legal pages. Each contains in the initial HTML: `<title>`, `meta description`, canonical, OG/Twitter tags, one `<h1>`, main text, images with `alt`, internal links as `<a href>` (not JS click handlers), and the page's JSON-LD (section 3). `curl` of the URL, with no JS, must show all of it.
2. **`dist/sitemap.xml` and `dist/robots.txt`** per section 4, generated from the same list that creates pages (so they cannot drift), live vs preview mode via `SITE_ENV`.
3. **Noindex shells**: `dist/cart/index.html`, `checkout`, `account`, `brand-admin`, `admin`, each with `<meta name="robots" content="noindex, nofollow">`, a title, no canonical needed, and not in the sitemap. `dist/404.html` with noindex.

### 9.2 Required details
- Config module `src/seo.mjs` or constants: `SITE_URL=https://69shop.in`, `SITE_NAME=69Shop`, `DEFAULT_OG_IMAGE`; env `SITE_ENV=live|preview` (preview adds global noindex and `Disallow: /`).
- Meta generator functions per page type using the templates in section 2, with truncation at word boundaries and **build warnings (and non-zero exit for missing title/description/canonical)**; duplicate title/description report across pages.
- Canonical builder from the output path only; always absolute, trailing slash.
- JSON-LD builders per section 3; escape `<`; **sanity-check** that Product `price` equals visible price, `priceCurrency` = INR, `availability` set; fail build if a Product page lacks `image`, `name`, `offers.price`.
- `catalog.json` additions needed in `export-catalog.mjs`: product `inStock` (boolean), optional `gtin`, `mpn`, `ogImage`, `updatedAt`; brand `updatedAt`; unique slug validation (brand, product, post) failing the build on duplicates; category slug and display name table.
- Asset pipeline (no bundler): content-hashed filenames for CSS/JS/fonts (`app.<hash>.css`) so immutable caching is safe; WebP images with `srcset` widths (for example 480/800/1200); build writes `width`/`height` from the image files; preload tag for the LCP image per page type; inline critical CSS.
- `redirects.json` input producing `firebase.json` redirects block (applied by Dax) and the report in 1.4.
- Internal links: all emitted with trailing slash; build verifies that every internal `href` resolves to a generated page (broken-link check, fail on 404).
- Breadcrumb HTML and JSON-LD generated from one data structure.
- Page-level `<html lang="en-IN">`; viewport meta; consistent `<meta name="theme-color">`.
- Journal posts: Markdown or JSON with the front-matter in 3.6; related products block linking to catalog pages.
- Self-hosted fonts as in 5.1.
- Output a build report: counts of pages by type, sitemap URL count, warnings.

### 9.3 Sofia's acceptance checks on each preview (curl, not browser)
1. `curl -s <url>/p/<slug>/ | grep -E "<title>|canonical|application/ld\+json|<h1"` shows all four.
2. `curl -sI <url>/p/<slug>` returns 301 to trailing slash; `/robots.txt` and `/sitemap.xml` return 200 with the right content type.
3. Sitemap URL count equals generated page count; every sitemap URL returns 200 and is self-canonical.
4. Preview host shows noindex; live build must not.
5. JSON-LD passes Rich Results Test (Product, Breadcrumb, Organization) and Schema.org validator; Product price in JSON-LD equals visible price.
6. Lighthouse mobile gates (section 5) on the five test URLs.
7. No page has a duplicate title or empty description; no title > 65 chars; no description > 160 chars.
8. Search Console URL Inspection (live URL test) shows rendered HTML contains product content after launch.

### 9.4 Dependencies on other people
| Who | Needs |
|---|---|
| Derek | confirm URL scheme (section 0), build requirements 9.1-9.2, `firebase.json` changes via Dax, `gtin`/`mpn` fields in brand template |
| Dax | `trailingSlash: true`, headers (4.3), redirects block, www to apex, DNS TXT for Search Console, launch-day steps |
| Diana | templates must have a single `<h1>`, semantic landmarks, breadcrumb markup, image width/height, 512x512 logo, 1200x630 default OG image, crawlable `<a>` links |
| Blake | per-post `targetKeyword`, `metaDescription`, cover with alt, 2+ catalog links, front-matter per 3.6 |
| Tess | add curl checks 9.3 and Lighthouse gates to the QA plan |
| Owner | legal entity details, support email, social URLs, shipping and returns decision, GST info, brand list, Search Console / Merchant Center / Bing steps (section 6), brand authorisation letters |
