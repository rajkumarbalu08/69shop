# Pre-render check, 2026-12-09 (Sofia, issues #3 and #8)

Method: `npm run build`, serve `dist/` with `python3 -m http.server`, fetch every HTML page with HTTP, parse with a throwaway script (scratchpad, not committed). Three builds: default (sample catalog), sample catalog forced to `sample:false` (simulates a real launch build), and `SITE_ENV=preview`.

## Results

| Check | Default (sample) build | Launch-like build (sample:false) | SITE_ENV=preview |
|---|---|---|---|
| Canonical on all 34 product/brand/category/brand-directory/new/help/legal/search/home pages | Pass, each equals its own https://69shop.in URL | Pass | Pass |
| JSON-LD parses (JSON.parse) | Pass: Product on 12, Brand on 2, CollectionPage on 5, BreadcrumbList on all prerendered, WebSite on home | Pass | Pass |
| Unique title and meta description (prerendered pages) | Pass | Pass | Pass |
| Sample data clearly marked | Pass: ribbon on every prerendered page, names "Sample ...", sitemap comment, everything noindex | n/a (flag forced off) | n/a |
| Sitemap valid XML, 20 unique URLs | Pass | Pass | No sitemap emitted (correct) |
| Sitemap lists only indexable pages | By design lists noindex pages (comment says so); robots.txt is Disallow: / | Fails for `/` only (see gap 1); other 19 URLs carry no robots meta | n/a |
| robots.txt | `Disallow: /`, plus /account/ /cart /checkout /order-confirmation | Allow /, Disallow /admin/ /brand-admin/ /account/ /cart /checkout /order-confirmation, Sitemap line. Pass | `Disallow: /` and the same list. Pass |
| noindex on cart, checkout, order-confirmation, account | Pass (noindex,nofollow) | Pass | Pass |
| Preview: noindex on every HTML file | n/a | n/a | Pass (no HTML file without noindex) |

`/admin/` is explicitly disallowed only in the launch-style robots.txt; in sample and preview builds `Disallow: /` covers it. `/cart` also matches `/cart.html`.

## Gaps found

1. Home page `/` (from `src/landing.html`) has a hard-coded `noindex`, title "69Shop landing (sample)" and description "design preview with sample content". It is listed in the sitemap. At launch this would block the home page. Fix is in `src/landing.html` (Diana's file, outside my edit scope). I added a build warning for this case. Needs Diana before 23 Dec. Also its description is 55 chars (short).
2. `dist/landing.html` was a duplicate of `/` (same title and description, no canonical). Fixed in `scripts/build.mjs`: it now gets the same head as `/`, so canonical points at `/`. Ideally drop landing.html from the launch build.
3. Static pages (404, account/sign-in, cart, checkout, order-confirmation, product.html, styleguide, lab/showroom) have no canonical and several have no or short meta descriptions. They are all noindex and not in the sitemap, so low risk. product.html (the old SPA shell) should not be reachable at launch.
4. Categories beauty-grooming and home-living are not built (under 3 products). Expected; the sample catalog is too small.
5. Sitemap has no lastmod for `/`; harmless.

## Not verified

- No Google Rich Results or schema.org validator run (no network use); JSON-LD was only checked as parseable and by eye for required Product/Offer fields.
- Not tested on the live host or Firebase Hosting rewrites (trailing slash, 404 behaviour, header redirects).
- Real catalog (data/catalog.json) does not exist yet; the launch-like build used the sample data with the flag flipped, so title/description length warnings on real names are untested.
- Image URLs in og:image and JSON-LD were not fetched.
- Core Web Vitals not measured.
