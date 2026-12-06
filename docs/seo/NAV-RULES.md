# SEO nav rules (Sofia, 2026-12-06)

Decided in the team meeting. Checked by `node tests/check-nav.mjs [dist]` (exit 1 on any FAIL). Each rule has a number matching the script.

| # | Rule | Why |
|---|---|---|
| 0 | One shared header (and footer) is injected by the build into every page. Drawer and dropdown markup are in the DOM. Every nav link is a plain `<a>` with a real `href` in the served HTML. | Crawlers follow only `<a href>` in the HTML they get; JS-built or `#`/`javascript:` links pass no link equity and hide pages. One header means one link graph. |
| 1 | Every `<a href>` in header, nav and footer points to a file or directory index that exists in `dist/`. No `#`-only, empty or `javascript:` hrefs. | Dead or fake links waste crawl budget and create 404s. |
| 2 | At most 8 top-level header links on every page (links inside dropdown/drawer sub-lists are not counted). | Keeps link equity concentrated on the key categories; a short menu is also usable on mobile. |
| 3 | Catalog nav uses only `/c/<slug>/`, `/b/<slug>/`, `/brands/`. Link a category only if its page is built (3+ products). Others show as plain "coming soon" text, not links. | Linking thin or missing pages creates soft 404s and dilutes the strong pages. |
| 4 | Home page only: a search form to `/search/` and exactly one `WebSite` JSON-LD with a parseable `SearchAction`. No other page has one. | Google reads the sitelinks search box from the home page; duplicates are ignored or flagged. |
| 5 | Every page except home has a breadcrumb: `<nav aria-label="Breadcrumb">` (matching the BreadcrumbList JSON-LD). Exceptions are listed in `BREADCRUMB_EXCEPTIONS` in the script (currently only `/404.html`). | Breadcrumb rich results and internal hierarchy links. |
| 6 | `/account/`, `/cart`, `/checkout` pages carry `noindex, nofollow` and are absent from `sitemap.xml`. Sign-in is treated the same. | Private, per-user pages should not appear in search or be advertised in the sitemap. |
| 7 | Every indexable page (no `noindex`) has exactly one `<h1>` and exactly one `rel="canonical"`. `--all` forces the check on noindex pages too. | Clear topic signal; avoids duplicate-URL ambiguity. |
| 8 | The header markup appears exactly once per page and is byte-identical on all pages except `aria-current`. | Guards against drift between templates and a double header in the DOM. |

Not covered by the script (manual): canonical URL value correctness, JSON-LD content beyond SearchAction, rendered mobile drawer behaviour, robots.txt, `/search/` being `noindex, follow`.
