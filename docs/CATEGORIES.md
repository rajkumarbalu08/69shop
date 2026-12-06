# 69Shop.in: Proposed launch categories (Derek, 2026-12-06)

**Status: PROPOSAL, owner to review.** Built for an Indian brands-only marketplace, 30-60 products at launch, SEO URLs `/c/<slug>/`.

## Top-level categories
| # | Category | Slug | Sub-categories (slug) | Why |
|---|---|---|---|---|
| 1 | Clothing | `clothing` | T-shirts `t-shirts`, Shirts `shirts`, Hoodies and sweatshirts `hoodies`, Trousers and denim `trousers`, Dresses and kurtas `dresses-kurtas` | Highest search volume, brands ship it easily, size variants already modelled |
| 2 | Footwear | `footwear` | Sneakers `sneakers`, Sandals and slides `sandals`, Formal `formal-shoes`, Boots `boots` | Strong brand-led buying intent |
| 3 | Bags and Accessories | `bags-accessories` | Backpacks `backpacks`, Tote and sling `totes-slings`, Wallets `wallets`, Belts `belts`, Caps and scarves `caps-scarves` | Low return risk, good first-order items |
| 4 | Jewellery and Watches | `jewellery-watches` | Earrings `earrings`, Necklaces `necklaces`, Rings `rings`, Watches `watches` | High value, gifting, visual |
| 5 | Beauty and Grooming | `beauty-grooming` | Skincare `skincare`, Hair care `hair-care`, Fragrance `fragrance`, Men's grooming `mens-grooming` | Indian D2C brands are plentiful here |
| 6 | Home and Living | `home-living` | Decor `decor`, Candles and fragrance `candles`, Kitchen and dining `kitchen-dining`, Bedding `bedding` | Distinct, design-led, suits the editorial look |
| 7 | Stationery and Gifts | `stationery-gifts` | Notebooks `notebooks`, Desk `desk`, Gift sets `gift-sets` | Cheap, easy to ship, seasonal gifting |
| 8 | Food and Wellness | `food-wellness` | Tea and coffee `tea-coffee`, Snacks `snacks`, Wellness `wellness` | Optional; adds shipping/FSSAI complexity, launch later |

## What to launch with (avoid empty categories)
- **Launch first (3-4):** `clothing`, `footwear`, `bags-accessories`, plus `home-living` or `beauty-grooming`, whichever the confirmed brands actually sell.
- **Rule:** a category or sub-category page is built only if it has **>= 3 active products**. With 30-60 products, show top-level pages first; sub-categories appear as filters until they hit 3+.
- **Hold back:** `food-wellness` (FSSAI, expiry, shipping), and any category with no confirmed brand.
- Final launch list must be decided from the real brands the owner confirms.

## Mapping to data and URLs
- `products.category` stores the **leaf slug** (e.g. `sneakers`). The taxonomy (top-level to leaves) lives in one file, `data/categories.json`, read by `scripts/build.mjs`; no Firestore collection needed at launch.
- URLs: top-level `/c/footwear/`, sub-category `/c/footwear/sneakers/` (build emits both; the top page lists all its leaves). Product URL stays `/p/<brand>/<slug>/`.
- Slugs: lowercase, hyphenated, plural, English; **never rename after launch** (use 301 redirects if forced).
- Each category page: unique H1, 100-150 words intro, canonical, BreadcrumbList JSON-LD, listed in `sitemap.xml`; empty pages are not emitted.
- Firestore rules `validProduct` should later check `category` against the allowed leaf list.

## Owner to confirm
1. Approve, trim or rename the 8 categories (anything missing for your brands?).
2. Which 3-4 to launch first, based on confirmed brands.
3. Are men/women/unisex splits wanted? Proposal: a filter, not separate categories, to keep URLs few.
