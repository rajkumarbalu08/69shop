# 69Shop.in: Launch categories (Derek, rev 3, 2026-12-06)

**Status: OWNER DECIDED (D13).** Brands-only marketplace, 30-60 products at launch. Supersedes rev 2 (which proposed 11 top-level categories).

## LAUNCH categories (exactly five)
| # | Category | Slug | Sub-categories (slug); shown as filters until each has 3+ products | Notes |
|---|---|---|---|---|
| 1 | Clothing | `clothing` | T-shirts `t-shirts`, Shirts `shirts`, Hoodies and sweatshirts `hoodies`, Trousers and denim `trousers`, Dresses and kurtas `dresses-kurtas` | Size variants already modelled |
| 2 | Footwear | `footwear` | Sneakers `sneakers`, Sandals and slides `sandals`, Formal `formal-shoes`, Boots `boots` | Brand-led buying intent |
| 3 | Beauty and Grooming | `beauty-grooming` | Skincare `skincare`, Haircare `haircare`, Fragrance `fragrance`, Grooming `grooming` | Re-promoted from later list (D13). Check cosmetics labelling, expiry and batch info with a lawyer/CA |
| 4 | Home and Living | `home-living` | Decor `decor`, Kitchen and dining `kitchen-dining`, Bedding and bath `bedding-bath`, Lighting `lighting` | Re-promoted from later list (D13). Bulky/fragile: confirm shipping |
| 5 | Electronics | `electronics` | none as URLs (see below) | ONE merged page (D13). Compliance: docs/COMPLIANCE-ELECTRONICS.md |

**Electronics is one page, `/c/electronics/`.** The six former groups are filters/tags only, not URLs: `audio`, `mobiles-accessories`, `computing`, `cameras`, `smart-home`, `wearables` (smartwatches and fitness bands sit here as `wearables`). A product has `category: "electronics"` and `tags: ["audio", ...]` (one group tag; extra type tags allowed). The duplicate leaves from rev 2 (earbuds, speakers, smartwatches, fitness bands, etc.) are removed as categories; they are values of `tags`/spec filters.

Navigation grouping (display only): **Fashion** = Clothing, Footwear; then Beauty and Grooming, Home and Living, Electronics.

## Later list (not at launch)
Advanced Gadgets `gadgets` (dropped from launch, D13; drones, AR/VR, portable power, creator gear may return later), Bags and Accessories `bags-accessories`, Jewellery and Watches `jewellery-watches` (smartwatches are Electronics), Stationery and Gifts `stationery-gifts`, Food and Wellness `food-wellness` (FSSAI, expiry). Slugs reserved. Any of these can be promoted only if a confirmed brand needs it (new decision).

## What to launch with (avoid empty categories)
- **Recommendation, launch first:** launch the five categories, but only emit pages for those that reach the rule below. Priority by confirmed brands: `clothing` and `footwear` first (lowest compliance load), then `beauty-grooming` and `home-living`, then `electronics` once at least 3 products have brand-supplied BIS/WPC numbers where applicable and warranty terms (COMPLIANCE-ELECTRONICS.md). A category without confirmed brands is held, not shown empty.
- **Rule:** a top-level category page is built only with **>= 3 active products**. Sub-categories are filters on the top page and get their own URL only at **>= 3 active products** in that sub-category. Electronics filter groups never get URLs. Empty pages are not emitted.
- Final list is decided from the real brands the owner confirms.

## Mapping to data and URLs
- `products.category` stores the **leaf slug** for clothing, footwear, beauty-grooming and home-living (e.g. `sneakers`), and the top-level slug `electronics` for all electronics. `products.tags` string[] holds electronics filter groups. Taxonomy lives in `data/categories.json` (read by `scripts/build.mjs`), with `group` (`fashion|beauty|home|electronics`) for nav.
- URLs: top-level `/c/clothing/`; sub-category `/c/clothing/t-shirts/` only when it has >= 3 products; electronics `/c/electronics/` only (filters via query/JS, `noindex` on filtered views or canonical to the top page). Product URL per SEO-PLAN (`/p/<brand>/<slug>/`).
- Slugs: lowercase, hyphenated, English; **never rename after launch** (301 if forced).
- Each category page: unique H1, 100-150 words intro, canonical, BreadcrumbList JSON-LD, in `sitemap.xml`. Electronics copy should be buying-guide style linking to `/journal/`.
- Firestore rules `validProduct` should later check `category` against the allowed list (rules do not restrict extra fields today; add type checks in sprint 2).

## Policies decided (see DECISIONS D13)
- Electronics warranty: handled by the BRAND; 69Shop shows terms and routes claims.
- Invoicing: OPEN compliance risk, CA must confirm (D13 item 4).
- BIS/WPC proof required per product where applicable.

## Still open
1. Men/women/unisex: a filter, not categories (proposal stands).
2. Electronics returns policy (replace-only, DOA window, sealed box) and refurbished items allowed or not.
3. Which brands are confirmed per category.
