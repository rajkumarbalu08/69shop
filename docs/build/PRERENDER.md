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

## Header section (shared header and footer, 6 Dec 2026)
- One header and one footer for every page: `partials/header.html` and `partials/footer.html` (Diana), injected at build time. Source pages and `scripts/templates/layout.html` carry only `<!--HEADER-->` and `<!--FOOTER-->` plus `/css/header.css` and `/js/nav.js` in head. `PARTIALS_DIR` overrides the partials folder (for stand-ins).
- Partials may contain only `{{CATEGORY_MEGA_ITEMS}}` and `{{CATEGORY_DRAWER_ITEMS}}`. The build generates both from the catalog for the five launch categories (clothing, footwear, beauty-grooming, home-living, electronics; numerals 01-05). Built category (3+ products) = link plus up to 3 brand links (most products first); unbuilt = "coming soon" markup, no link. One-line descriptions live in `MEGA_DESC` in build.mjs.
- Exempt from chrome: `lab/showroom.html` (own dark surface). Everything else must have both markers.
- Home: `src/index.html` is deleted. `dist/index.html` is generated from `src/landing.html` plus canonical, og:url and WebSite/SearchAction JSON-LD (target `/search/?q={search_term_string}`). `dist/landing.html` still exists as a plain copy (it carries noindex). The landing's own noindex stays until the owner signs off.
- Search: `/search/` (noindex,nofollow, not in sitemap) reads `?q=` and filters `/search-index.json` (name, brand, category, url) client-side. Basic by design.
- `/account/**` and `cart.html` are forced to `noindex,nofollow`, are never in the sitemap (build fails if listed), and robots.txt has `Disallow: /account/` and `Disallow: /cart`.
- Build fails on: a missing/extra marker, an old inline `<header>`/`<footer>` in a source page, missing header.css/nav.js, a marker or `{{TOKEN}}` left in output, not exactly one `<header>` and one `<footer>` in a built page, `src/index.html` existing, noindex,nofollow missing on cart/account.
