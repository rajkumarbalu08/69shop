# QA report: new header, menus and sign-in screen (Tess, 2026-12-07)
Build: `node scripts/build.mjs` on branch dev. Served a copy of dist/ on python http.server :9137. Real Chrome (chrome-linux64) through Playwright. Screenshots in /tmp/tess-header, scripts in /tmp/tess-hscripts (not in the repo).

## Verdict: PASS with conditions
0 S1, 0 S2, 5 S3, 3 S4 (BUG-005 to BUG-012). No blocker for the header. S3 items need Derek's OK after the 19 Dec freeze; BUG-007 and BUG-009 must be fixed before auth goes live.

## Results
| # | Area | Result |
|---|---|---|
| 1 | Keyboard desktop | PASS. Order: skip link, logo, Categories, Brands, New arrivals, search input, search button, Sign in, Bag. Enter and Space open Categories, Escape closes and returns focus to the button, outside click, link click and tabbing out of the last panel link close it. Skip link works (focus continues at first content link). BUG-006: panel links come after Bag in Tab order. |
| 1 | Keyboard mobile and drawer | PASS. Order: skip, logo, search, Bag, Menu. Drawer opens with focus on Close, Tab loops inside (30 Tabs, Shift+Tab wraps), Escape, Close button, backdrop (768) and links close it, focus returns to Menu, scroll locked. Resizing to desktop closes the drawer and unlocks scroll. Mobile search row: focus to input, Escape returns focus to the toggle. BUG-011: backdrop 6 px at 390. |
| 2 | Widths 360, 390, 768, 900, 1024, 1440 x 10 pages (360 runs) | PASS. No horizontal overflow, no console errors/warnings, no failed requests, 0 header controls under 44 px (probe covered links, buttons, inputs). Header height 57 px under 900, 65 px from 900. Breakpoint exact at 899/900. At 900 the row fits (no overlap, admin state included). /account/sign-in.html was used because plain python cannot serve the clean URL. |
| 3 | 200 percent zoom | PASS. Desktop 1280 at 200 percent (640x400) and mobile 360 at 200 percent (360x225), plus 320x256: no overflow, header not clipped, drawer scrolls, last link reachable, Close stays visible. At 180 px CSS width (400 percent of 720) page overflowed 46 px; that is beyond WCAG reflow (320 px), noted only. |
| 4 | Reduced motion | PASS. No-preference: hdr-slide 0.12s. Reduce: animation none. |
| 5 | Search | PASS. Header (desktop, mobile row, drawer) goes to /search/?q=tee with 3 results; empty query shows "Type a product, brand or category."; nonsense shows "No results"; an HTML query is escaped. BUG-010 (cosmetic). |
| 6 | Account states | PASS. Out: Sign in. in: Orders, Profile, Sign out. brand: adds Brand dashboard. admin: adds Admin. No admin link for shoppers. Same lists in the drawer. Escape and Tab-out close the menu. Script name `<img onerror>` is not executed (only a title attribute). BUG-007, BUG-009. |
| 7 | Sign-in | PASS with BUG-008. Labels for email and password, aria-live regions present (assertive error, polite status), Google button disabled with visible note, noindex,nofollow, header and footer present, gate clears when SHOP_AUTH_LIVE and shop69:auth. |
| 8 | `node tests/check-nav.mjs` | PASS, all 8 rules, 33 pages. Rule 7 checked 0 pages (all noindex in this build). |
| 9 | Bag count | PASS. Updates on reload, on storage event from another tab (9), garbage gives 0, 1234 fits at 360. BUG-012. Not tested: same-tab add-to-bag (the product page has no add button yet), so the 60 ms click refresh is unverified. |
| 10 | No JavaScript | Honest: desktop works (Brands, New arrivals, search, Sign in, Bag; Categories button dead). Mobile: only logo and Bag work; Menu and search icon are visible but dead; the footer's 10 links are the only navigation. BUG-005. |

## Not verified
Real phones, Safari, Firefox, Samsung Internet; any screen reader (names and live regions read only from the DOM); real auth flows and Firebase; same-tab add-to-bag; Lighthouse; contrast was judged visually only.

## Bugs
BUG-005 S3 no-JS dead buttons; BUG-006 S3 panel Tab order; BUG-007 S3 sign-out not reverted; BUG-008 S3 sign-in note not linked; BUG-009 S3 signed-in links 404; BUG-010 S4 search prefill; BUG-011 S4 backdrop sliver; BUG-012 S4 fractional qty.
