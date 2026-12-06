# 69Shop.in Device, Network and Budget Matrix (S1-07)

Indian traffic is mostly mid-range Android on Chrome over 4G. Mobile is the primary target (PROJECT rule 5).

## 1. Device and browser matrix
| Tier | Device / browser | Widths | Scope |
|---|---|---|---|
| A (every pass) | Mid-range Android (e.g. Redmi Note / Realme / Galaxy A series, 4 GB RAM, Android 12+), Chrome | 360 | Full regression, real device, Lighthouse throttled |
| A | iPhone Safari (iPhone 12-15, iOS 16+) | 390 | Full regression (sticky bars, 100vh, date/number inputs, Razorpay modal) |
| A | Desktop Chrome (latest) | 1280, 1440 | Full regression, DevTools emulation for others |
| B (Pass 2) | Samsung Internet (latest, on Samsung phone) | 360 | Smoke + checkout + dark-mode/auto-forced colours check |
| B | Desktop Firefox (latest) | 1280 | Smoke + checkout + admin |
| B | Desktop Edge (latest) | 1440 | Smoke + checkout |
| B | Tablet, iPad Safari or Android tablet | 768 | Layout, nav, grid breakpoints |
| C (best effort) | Low-end Android 4 GB or less, Android Go / Chrome 100+ | 360 | Scroll smoothness, 3D never loads |
Rule: Tier A on real devices at G3 and G4; emulation allowed for B/C on other days.

## 2. Viewport widths
360 (small Android, primary), 390 (iPhone), 768 (tablet), 1280 (laptop), 1440 (large desktop). Also check 320 once for overflow and 1920 once for max-width. For each: no horizontal scroll, tap targets >= 44 px (min 24 px WCAG 2.2), text readable at 200% zoom, orientation change on 360/390.

## 3. Network profiles
| Profile | Throttle | Use |
|---|---|---|
| 4G slow (baseline for Lighthouse mobile) | 1.6 Mbps down, 750 kbps up, 150 ms RTT, 4x CPU slowdown | Every perf check, checkout |
| 3G | 400 kbps down, 400 kbps up, 400 ms RTT, 6x CPU | Catalog, PDP, cart usable; images lazy; no blocking JS |
| Offline / flaky | Toggle offline mid-checkout; 5% packet loss if possible | Error messages, no double charge on retry |
| Fast Wi-Fi | none | Desktop baseline |
Also test `saveData` on and Lite mode in Chrome Android.

## 4. Accessibility checks (WCAG 2.2 AA)
- axe-core (or Lighthouse a11y) on: home, catalog, brand, PDP, cart, checkout, login, account, brand dashboard, admin, legal page. Target: 0 critical/serious.
- Keyboard only: logical tab order, visible focus ring, no trap, skip link, modals close on Esc and return focus, Razorpay modal reachable.
- Screen reader smoke (TalkBack on Android, VoiceOver on iPhone): nav, product price/variant, cart updates announced (aria-live), form errors announced.
- Contrast: text 4.5:1, large text and UI 3:1; check red accent on cream and black, and disabled/sold-out states.
- Forms: labels, autocomplete attributes (name, tel, postal-code, address), error text linked via aria-describedby, numeric inputmode.
- Images: meaningful alt, decorative alt="".
- `prefers-reduced-motion`: all reveal, parallax, smooth-scroll and 3D auto behaviour off.
- Zoom 200% and text-spacing without loss; no content only on hover.
- Language attr `lang="en-IN"`, one h1 per page, landmark regions.

## 5. Performance budgets (mobile, 4G slow profile, 3D disabled, per D5)
| Metric | Budget (green) | Fail |
|---|---|---|
| Lighthouse Performance (mobile) | >= 90 on home, brand, PDP, catalog; >= 85 cart/checkout | < 80 |
| Lighthouse Accessibility / Best practices / SEO | >= 95 / >= 95 / >= 95 | < 90 |
| LCP | <= 2.5 s (target 2.0 s) | > 4.0 s |
| CLS | <= 0.1 (target 0.05) | > 0.25 |
| INP | <= 200 ms (target 150 ms) | > 500 ms |
| TBT (lab proxy for INP) | <= 200 ms | > 600 ms |
| FCP | <= 1.8 s | > 3.0 s |
| JS transferred per page (excl. Firebase SDK if loaded lazily) | <= 100 KB gz own JS; <= 200 KB gz total first load | > 300 KB gz |
| CSS | <= 40 KB gz | > 80 KB gz |
| Page weight first load | <= 1 MB (home <= 1.5 MB) | > 2.5 MB |
| Images | WebP/AVIF, hero <= 150 KB, card <= 40 KB, explicit width/height, lazy below fold | any > 300 KB |
| 3D (showroom only, not in CWV gate) | GLB <= 1.5 MB, poster <= 80 KB, three.js loaded only on intent | three.js on any other page |
| Fonts | <= 2 families on swiss, `font-display: swap`, preload display face only | FOIT or CLS from fonts |
Measure: Lighthouse CLI median of 3 runs on the preview URL, plus PageSpeed Insights field data after launch. Record results in docs/reports. Any page under "Fail" is an S2; under green but above fail is S3.
