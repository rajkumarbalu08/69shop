# Header auth contract (nav.js reads this)

Owner: Priya (`src/js/auth.js`). Reader: `src/js/nav.js` and any page script.

## Globals
- `window.SHOP_AUTH` object, always set after `initAuth()` runs:
  - signed out: `{ state: 'out' }`
  - signed in: `{ state: 'in', role: 'shopper' | 'brand' | 'admin', name: string }`
- `window.SHOP_AUTH_LIVE` boolean. `false` while real sign-in is disabled (this sprint until the gate). When false, nav.js should show the sign-in entry as a visible but non-functional/"coming soon" control, not a broken button.
- Event `shop-auth` on `window` (CustomEvent), `detail` is the same object as `SHOP_AUTH`. Fired on init and on every change.

## Rules
- `role` comes only from Firebase custom claims. `brand` requires a `brandId` claim, otherwise it degrades to `shopper`. Missing claim = `shopper`.
- `name` is the display name, else the email part before `@`, else `Account`. Render with `textContent`, never `innerHTML`.
- No uid, email, token or claims are exposed on the contract.
- Nav must tolerate `window.SHOP_AUTH` being undefined (script not loaded yet) and treat it as `{state:'out'}`; then listen for `shop-auth`.

## Menu suggestion
out: Sign in. in/shopper: Orders, Account, Sign out. brand: Brand dashboard, Sign out. admin: Admin, Sign out.
