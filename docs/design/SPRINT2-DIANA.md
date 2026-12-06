# Sprint 2 notes (Diana): S1-08 landing, S1-11 product + cart
Files: src/landing.html, product.html, cart.html, js/landing.js, js/cart.js, css/pages.css (+1 appended `.btn--lg` block in components.css).
- All brands, products, prices, thresholds are SAMPLE. Free-shipping threshold is 999 (from the plan). The flat rate (99) is a placeholder pending the owner's shipping decision.
- Cart: localStorage key `shop69.cart.v1`, try/catch with in-memory fallback. `/cart.html?demo` seeds demo lines. `window.Shop69Cart` is the small API.
- Poster block on the landing hero is the slot for the later 3D hero.
- Pages use absolute /css and /js paths, like styleguide.html. Fraunces is loaded on all three (Atelier strips only on landing; trim later).
