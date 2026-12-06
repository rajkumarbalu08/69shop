# 3D hero spike (S1-12), Kai, 6 Dec 2026

Files: `src/lab/showroom.html`, `src/lab/showroom.js` (this note). Branch `dev`, nothing deployed.

## Recommendation: CONDITIONAL GO (desktop only, hero products only)
Ship 3D as a bounded, opt-in extra (D5), first on the Should cut line. The code path is safe for the main funnel: zero three.js bytes before a click, zero CLS, kill switch works, touch / reduced-motion / <1024px never see the button. We could NOT prove frame rate on real hardware, so the GO is conditional.

Conditions:
1. A real GLB <= 1.5 MB (Draco/meshopt, WebP textures) and <= 5 models total; the spike used a procedural model (about 40 KB equivalent of geometry in code), so real model cost is unmeasured.
2. Poster must be a real raster (WebP <= 80 KB), not SVG (see finding 1).
3. Before the Sprint 2 gate, someone with a mid-range Android or a desktop with a real GPU runs `showroom.html` (or the PDP toggle) and records fps; if median desktop fps < 30 on an integrated GPU, drop to NO-GO and keep posters.
4. Desktop only (>=1024px, fine pointer, deviceMemory >=4 where reported, no saveData, no reduced motion). Mobile never loads three.js.

## Method
- Chrome (`/tmp/chromedl/chrome-linux64/chrome`) via Playwright Python, headless, viewport 1280x800, cache disabled.
- CDP throttling: `Emulation.setCPUThrottlingRate` 4x; `Network.emulateNetworkConditions` latency 150 ms, 1.6 Mbps down, 750 kbps up (the "4G slow" profile in DEVICES.md section 3; roughly Fast 3G class). Also ran 1x CPU for context.
- GL: SwiftShader (`--use-angle=swiftshader`), i.e. software rendering on this VM's CPU. Pessimistic and not a phone; see "Not measured".
- three.js: `three@0.160.1` (published 22 Jan 2024), `https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.min.js`, HTTP 200 (cdnjs has no r160 module build: 404). Loaded by dynamic `import()` after click, 5 s timeout fallback.
- Bytes: CDP `Network.loadingFinished.encodedDataLength` (compressed on the wire). LCP/CLS: PerformanceObserver (`largest-contentful-paint`, `layout-shift`, buffered). Click to first frame: `performance.now()` at click handler start to the first `renderer.render()` completing. fps: rAF deltas for 5 s while the model auto-spins through a test hook (`window.__showroomSpin`, benchmark only; auto-rotate is off by default in the UI).
- Harness: `/tmp/kai-bench.py` (not in repo). Screenshots: `/tmp/kai-shots/`.

## Numbers (4x CPU, 4G-slow network, SwiftShader; two runs, rounded)
| Metric | Result | Budget (DEVICES.md section 5) |
|---|---|---|
| LCP, poster only (WebP 11 KB stand-in, `<img>`) | 0.9 to 1.0 s (0.7 s on one earlier run); element = poster IMG | <= 2.5 s: pass |
| LCP with the shipped inline-SVG poster | 1.2 to 1.4 s, but element = H1 text, not the poster | see finding 1 |
| CLS before / after enabling 3D | 0 / 0.00002 | <= 0.1: pass |
| JS transferred before 3D | 8.6 KB (own showroom.js, uncompressed local server; about 3 KB gz) | <= 100 KB gz own: pass |
| JS transferred after 3D | 144.4 KB (three.js 135.9 KB gz + own 8.6 KB) | <= 200 KB gz total first load: pass, but on click only |
| Click to first rendered 3D frame | 1.76 s (4x CPU), 1.47 s (1x CPU) | 5 s fallback timeout: pass |
| Avg fps over 5 s rotation | 3.2 to 3.3 (4x CPU), 3.4 (1x CPU) | target 30 on desktop: FAIL under SwiftShader |
| Worst frame time | 617 ms (4x), 550 ms (1x); median 333 ms | not meaningful on software GL |
| Gating | button hidden under `prefers-reduced-motion` and under touch/390px emulation; kill switch returns to poster | pass |

## Findings
1. **An inline SVG poster is not an LCP candidate, and neither is a low-entropy SVG `<img>`.** Chrome ignores inline `<svg>` and very low bytes-per-pixel images for LCP; with the SVG poster the LCP element was the H1. A real photographic WebP poster (<= 80 KB) is picked up as LCP. The spike keeps the SVG so the repo has no binary asset; production must use a WebP with explicit width/height, `fetchpriority="high"`, and 3D must never replace it before it has painted.
2. The three.js cost (about 136 KB gz) is only paid on click, so it does not touch the Lighthouse run (D5). On a fast connection it adds roughly 0.5 s to 1 s before first frame; on 4G slow plus compile time it was about 1.5 to 1.8 s.
3. First-frame time was dominated by shader compile and PMREM environment generation on software GL, not by the network.

## Poster-vs-3D decision rule (runtime, per page load)
Show only the poster (no 3D button at all) if any is true: viewport < 1024 px; `pointer: coarse` or `hover: none`; `prefers-reduced-motion: reduce`; `navigator.deviceMemory` < 4; `connection.saveData`; user pressed "Turn off 3D" (kill switch, remembered for the session); WebGL context creation fails; three.js or GLB not loaded within 5 s. Otherwise show "View in 3D"; load three.js and the GLB only on that click. Do not auto-load on scroll/visibility in v1. Pause rendering when the tab is hidden or the stage is off-screen (implemented). Recommended addition after real-device data: cap at 30 fps and drop pixel ratio to 1 if frame time stays over 33 ms for 2 s, then fall back to the poster.

Budget mapping: poster <= 80 KB and three.js on intent only (DEVICES.md 3D row); mobile Lighthouse is measured with 3D disabled so LCP/CLS/JS budgets are unaffected; showroom page is outside the CWV gate but its poster is still the LCP element.

## What I could NOT measure
- Real GPU performance: no real Android phone or desktop GPU here. SwiftShader fps (about 3) says nothing about real devices; a rounded box with PBR material and a few capsules is trivially cheap on any hardware GPU, but that is an expectation, not a measurement.
- A real GLB: geometry, Draco decode time, texture memory and the 1.5 MB transfer are untested. Draco decoder bytes (served from the same CDN) would add to the JS figure.
- Thermal throttling, battery, memory pressure, Safari/WebKit and Firefox.
- Lighthouse scores, real INP, and a visual comparison on a 360 px Android (3D is blocked there by design).
- CDP throttling emulates network and CPU only; it does not emulate a mobile GPU.
