# Pre-render build (Ethan, first slice, 6 Dec 2026)

`npm run build` = `node scripts/build.mjs`: copies `src/` to `dist/`, then, if a catalog exists, pre-renders pages (D3, SEO-PLAN). Zero dependencies.

## Inputs
- `CATALOG_PATH` (optional, absolute or relative to cwd). Default: `data/catalog.sample.json`, else `data/catalog.json`. No catalog = plain copy only.
- `SITE_ENV=preview`: every page `noindex`, robots.txt `Disallow: /`, no sitemap. Any other value is treated as live-capable; the real export must set `"sample": false`.
- Catalog shape: see `data/catalog.sample.json` (`sample`, `brands[]`, `products[]`; price/mrp integer paise; `brandSlug`, `category` leaf slug, `images[]`, `inStock`).

## Output
`/c/<top-category>/` (only with >= 3 products), `/brands/`, `/b/<slug>/`, `/p/<slug>/`, `sitemap.xml`, `robots.txt`. Templates in `scripts/templates/`. Each page: title (<=60, hard fail >65), description (<=155, hard fail >160, warn <120), trailing-slash canonical, OG, one h1, BreadcrumbList + Brand/Product JSON-LD (INR, InStock/OutOfStock), linked css (`pages.css` only if present).
`"sample": true` => every page gets `noindex` and a SAMPLE DATA ribbon, and robots.txt disallows all (sitemap still written for testing, with a comment).

## Fails the build
Duplicate or malformed slugs (brand/product), missing name/description/title, product without image or integer price, mrp < price, unknown brand, category slug malformed or not in taxonomy, duplicate title/description across pages.

## Not yet done
Sub-category pages, home/static/journal pages, `/c/` index, Organization JSON-LD, OG 1200x630 images (sample uses SVG), srcset/WebP, hashed assets, redirects.json, shipping/return JSON-LD (owner decisions), `data/categories.json` (taxonomy is a constant in build.mjs), sitemap lastmod from git. `scripts/export-catalog.mjs` is a stub (exits 1). Hosting `trailingSlash` is not applied (firebase.json untouched).
Sample data yields only 3 category pages (home-living has 2 products, beauty-grooming 1) on purpose, to exercise the >= 3 rule.
