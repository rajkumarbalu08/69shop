# Header and menus spec (Diana)

Files: `partials/header.html`, `partials/footer.html`, `src/css/header.css`, `src/js/nav.js`, `src/account/sign-in/index.html`, `src/css/account.css`.
Pages load `tokens.css, base.css, components.css, header.css` and `nav.js` (defer), and contain `<!--HEADER-->` / `<!--FOOTER-->`. Sign-in also loads `account.css`. Header is light-only Swiss (no Atelier). Sample banner is not part of it.

## Behaviour
- Breakpoint 900px (56.25em). Desktop: one row: logo, Categories (disclosure button, aria-expanded/aria-controls, not role=menu), Brands, New arrivals, search form (`/search/`, `q`), Account, Bag + count.
- Categories panel: full width, hairline grid of 5 from `{{CATEGORY_MEGA_ITEMS}}`. Closes on Escape (focus back to button), outside click, tabbing out, link click.
- Mobile: logo, search toggle (opens a search row), Bag + count, Menu. Drawer from the right (120ms slide, none under reduced motion): search, categories (`{{CATEGORY_DRAWER_ITEMS}}`), Brands, New arrivals, Account, Bag. Focus goes to Close, Tab is trapped, Escape/backdrop/Close/link close it, focus returns to Menu, scroll locked with scrollbar compensation (`html.hdr-lock`).
- All links are in the HTML. JS only toggles `hidden`. Without JS desktop links work; the mobile drawer needs JS.
- Bag count: `localStorage['shop69.cart.v1']` sum of `qty`, updated on `storage`, `pageshow`, any click (60ms later) and optional event `shop69:cart-change`.
- Account: `window.SHOP_AUTH = {state, role, name}`; absent or `out` shows plain "Sign in" (/account/sign-in/). `in` shows an Account disclosure (Orders, Profile, Sign out, plus Brand dashboard for role brand, Admin for admin). After setting SHOP_AUTH, auth.js should dispatch `document` event `shop69:auth`. Sign out calls `window.SHOP_AUTH_SIGNOUT()` if defined, else dispatches `shop69:signout`.
- QA only: `?demo=in|brand|admin` previews signed-in states (commented in nav.js; remove or keep, it grants nothing).
- Sign-in controls carry `data-auth-gate` (disabled) and the note `data-auth-note`; both clear when `window.SHOP_AUTH_LIVE === true` (checked on load and on `shop69:auth`).

## Assumed hrefs (confirm which pages exist)
/, /brands/, /new/, /cart.html, /search/, /account/sign-in/, /account/orders, /account/profile, /brand/, /admin/, /help/returns/, /help/shipping/, /help/contact/, /legal/terms/, /legal/privacy/.

## Old CSS
`.site-header*`, `.nav-toggle`, `.site-menu` in components.css and `.nav-cart` in pages.css become unused once pages use the partial (Ethan can delete them). `.logo`, `.site-footer` still used by the footer.
