# tests/

## smoke.py - real-browser smoke harness (Chromium only)
Runs `node scripts/build.mjs`, copies `dist/` to a temp dir (the repo copy is never served or edited), serves it with a local http.server, and drives real Chromium via Playwright at 360x800, 390x844, 768x1000, 1280x800 and 1440x900.

    /tmp/pwenv/bin/python tests/smoke.py                      # styleguide + landing/product/cart if present in src/
    /tmp/pwenv/bin/python tests/smoke.py styleguide.html      # chosen pages (paths relative to dist/)

Env: `CHROME` (default /tmp/chromedl/chrome-linux64/chrome), `SHOTS` (default /tmp/tess-shots; screenshots and results.json go here, never into the repo).

Checks per page and viewport: horizontal overflow, console errors/warnings and page errors, failed or 4xx requests, broken images, unresolved links and anchors, clipped text (overflow hidden), tap targets < 44px (inline links reported separately as S4), focus ring on first 10 Tab stops (screenshots), contrast of computed text/background pairs (4.5:1, 3:1 large), reduced-motion emulation (content still complete, no running animations), and a hand-written axe-like pass (lang, viewport, landmarks, one h1, heading order, alt text, form labels, link/button names, duplicate ids, skip link).
Output: a per-viewport findings list with a suggested severity (S1-S4 per docs/qa/SEVERITY.md). Severities are a starting point; Tess confirms.

Limits: not real devices, no Safari/Firefox, no throttling, no Lighthouse, no screen reader, no zoom 200%, contrast ignores images and gradients, only static first-load state (no interaction flows).
