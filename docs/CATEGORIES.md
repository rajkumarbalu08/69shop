# 69Shop.in: Proposed launch categories (Derek, rev 2, 2026-12-06)

**Status: PROPOSAL rev 2, owner to review.** Rev 2 refocuses on the owner's themes: FASHION, ELECTRONICS and ADVANCED GADGETS (these also match the blog themes). Brands-only marketplace, 30-60 products at launch, SEO URLs `/c/<slug>/`.

## Top-level categories (core)
| # | Category | Slug | Sub-categories (slug) | Why |
|---|---|---|---|---|
| 1 | Clothing | `clothing` | T-shirts `t-shirts`, Shirts `shirts`, Hoodies and sweatshirts `hoodies`, Trousers and denim `trousers`, Dresses and kurtas `dresses-kurtas` | Highest search volume, size variants already modelled |
| 2 | Footwear | `footwear` | Sneakers `sneakers`, Sandals and slides `sandals`, Formal `formal-shoes`, Boots `boots` | Strong brand-led buying intent |
| 3 | Bags and Accessories | `bags-accessories` | Backpacks `backpacks`, Tote and sling `totes-slings`, Wallets `wallets`, Belts `belts`, Caps and scarves `caps-scarves`, Sunglasses `sunglasses` | Low return risk, good first-order items |
| 4 | Jewellery and Watches | `jewellery-watches` | Earrings `earrings`, Necklaces `necklaces`, Rings `rings`, Watches `watches` | High value, gifting. Smartwatches live in Electronics/Gadgets, not here |
| 5 | Audio | `audio` | Earbuds and headphones `headphones`, Speakers `speakers`, Soundbars `soundbars` | Top-selling Indian electronics segment, strong brands |
| 6 | Mobiles and Accessories | `mobiles-accessories` | Smartphones `smartphones`, Cases and covers `cases`, Chargers and cables `chargers-cables`, Power banks `power-banks` | Huge search volume; accessories are low-risk first items |
| 7 | Computing | `computing` | Laptops `laptops`, Tablets `tablets`, Keyboards and mice `keyboards-mice`, Storage `storage`, Monitors `monitors` | High value, spec-driven |
| 8 | Cameras | `cameras` | Action cameras `action-cameras`, Mirrorless and DSLR `mirrorless-dslr`, Lenses and tripods `lenses-tripods` | Overlaps creator gear; keep brand-only |
| 9 | Smart Home | `smart-home` | Smart lighting `smart-lighting`, Plugs and sensors `plugs-sensors`, Security cameras `security-cameras`, Voice assistants `voice-assistants` | Bridges Electronics and Gadgets |
| 10 | Wearables | `wearables` | Smartwatches `smartwatches`, Fitness bands `fitness-bands`, Smart rings `smart-rings` | Single home for wearables (Electronics) |
| 11 | Advanced Gadgets | `gadgets` | Drones `drones`, AR/VR `ar-vr`, Portable power `portable-power`, Creator gear `creator-gear`, Smart-home tech `smart-home-tech`, Smart wearables `smart-wearables` | Owner's blog theme; the differentiator and the editorial hook |

Grouping for navigation (display only, not URLs): **Fashion** = 1-4; **Electronics** = 5-10; **Advanced Gadgets** = 11. Rule to avoid duplicates: a product has exactly one leaf. Mainstream devices go in Electronics categories (e.g. a standard smartwatch in `wearables`); new-category, frontier or enthusiast devices (drones, AR/VR headsets, portable power stations, gimbals/capture, mics for creators) go in `gadgets`. Owner may decide to merge 5-10 into fewer pages (see Q3).

## Later list (not at launch; trimmed from rev 1)
Beauty and Grooming `beauty-grooming`, Home and Living `home-living`, Stationery and Gifts `stationery-gifts`, Food and Wellness `food-wellness` (FSSAI, expiry, shipping). Slugs are reserved; revisit after launch once core categories are stocked.

## What to launch with (avoid empty categories)
- **Recommendation, launch first (4-5 top-level pages):** `clothing`, `footwear`, `bags-accessories`, plus `audio` and/or `mobiles-accessories` (accessories sell easily and ship small), and `gadgets` if at least 3 gadget products are confirmed. Pick by the real brands confirmed.
- **Rule:** a category or sub-category page is built only if it has **>= 3 active products**. With 30-60 products, show top-level pages first; sub-categories appear as filters until they hit 3+. Empty pages are not emitted.
- **Hold back:** all "later" categories, and any category with no confirmed brand. Electronics high-ticket items (laptops, cameras) wait until warranty, GST and returns handling is settled (see DATA-MODEL section 2a).
- Final launch list must be decided from the real brands the owner confirms.

## Mapping to data and URLs
- `products.category` stores the **leaf slug** (e.g. `sneakers`). The taxonomy (top-level to leaves) lives in one file, `data/categories.json`, read by `scripts/build.mjs`; no Firestore collection needed at launch. Taxonomy needs a `group` (`fashion|electronics|gadgets`) for nav.
- URLs: top-level `/c/audio/`, sub-category `/c/audio/headphones/` (build emits both; the top page lists all its leaves). Product URL per SEO-PLAN (`/p/<slug>/`). Note: SEO-PLAN currently shows only `/c/<category-slug>/`; Derek/Sofia to align on one or two levels.
- Slugs: lowercase, hyphenated, English; **never rename after launch** (use 301 redirects if forced).
- Each category page: unique H1, 100-150 words intro, canonical, BreadcrumbList JSON-LD, listed in `sitemap.xml`. Electronics pages should use buying-guide copy linking to `/journal/` posts.
- Firestore rules `validProduct` should later check `category` against the allowed leaf list (rules do not restrict extra product fields today, so `specs`, `warranty`, `gstRate` need no rules change; add type checks in sprint 2).

## Owner to confirm
1. Approve the Fashion + Electronics + Advanced Gadgets taxonomy; anything missing or to merge?
2. Which 4-5 to launch first, based on confirmed brands (do you have electronics and gadget brands, and are they authorised sellers/distributors)?
3. Merge Audio, Mobiles, Computing, Cameras, Smart Home, Wearables into one `electronics` top level with leaves, or keep 6 separate pages? (Proposal: separate if >= 3 products each, else one `electronics` page.)
4. Men/women/unisex: a filter, not separate categories (proposal).
5. Electronics policy (needed before listing): warranty handling (brand vs marketplace), GST rate per product, BIS/WPC compliance proof from brands, returns policy for electronics (replace-only, DOA window, sealed-box rule), refurbished items allowed or not.
