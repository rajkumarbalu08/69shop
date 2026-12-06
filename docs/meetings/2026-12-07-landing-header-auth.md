# Landing review, header and menu redesign, authentication plan

- Room: Boardroom
- Project: 69Shop
- Requested by: Raj
- Attendees: Mark, Derek, Diana, Ethan, Priya, Tess, Sofia
- Mode: working session (real agents read the screenshots and code before speaking)
- Times are approximate: statements were logged in the order they arrived.

**Topic:** Review the landing page design, redesign the header and menus (main concern), and plan authentication. The team decides; Derek and Mark then proceed with the changes.

## Transcript

_Meeting started in the Boardroom. 7 attendees. Requested by Raj. Agenda: 1) landing page design review, 2) header and menu redesign, 3) authentication plan. The team decides; Derek and Mark proceed with the changes._

**Mark:** Welcome, everyone, and thanks for joining. Raj asked us for three things, in this order. First, the header and menus, because that is his main worry, and the header is on every page, so getting it right fixes the most at once. Second, a design review of the landing page. Third, a plan for sign-in. Diana, I want your eye on visual look and structure. Ethan, tell us how to build one shared header across the pre-rendered and static pages. Priya, give us the sign-in plan. Tess, you cover accessibility and testing. Sofia, you cover crawlable navigation. Each of you, please name your single most important problem and give one concrete proposal. Derek will decide after everyone has spoken.

**Diana:** My biggest problem is that the header has no job. On desktop the logo sits alone on one row with the links stacked underneath, so we waste height and bury navigation. The home page has no search, account or bag. The landing page shows Bag twice, and the two headers don't match. I'd build one header for both pages. The desktop bar is a single row with the logo on the left. Next come Categories, Brands and New arrivals, then a wide search field, then Account and Bag with its count. Categories opens a full-width dropdown with the five categories in a hairline grid, each with a giant red numeral, a one-line description and three top brands. On mobile the bar holds the logo, a search icon, the bag and a menu button. The drawer slides over from the right with search first, then categories, account and bag. On the landing page I'd keep the big red 69 poster and the hairline grid.

**Tess:** My biggest problem is that the two headers are different products. The home page has no Bag and a six item menu, while the landing page has Bag, a banner and a four item menu, so shoppers lose their place. The button itself is sound, with aria-expanded, aria-controls, and Escape closing it. The new header must be one shared component, a disclosure navigation, not an ARIA menu role, with focus staying on the button, visible focus rings, targets of at least 44 pixels, since our report shows nav links at 28 and the skip link at 41, and reduced motion honoured. Before sign-off I will test keyboard only, 360 and 390 widths, 200 percent zoom, a screen reader, and on sign-in the labels, error announcements, and password manager autofill.

**Ethan:** I found five header versions, and the real problem is that they don't share one source. Index has no bag and links to category pages. Landing, product and cart carry a copy-pasted second version with a bag counter and a different menu. The styleguide has a third, and the build template used for generated brand and category pages has a fifth, with no drawer at all. Two homepages with two different logos and menus is the worst of it. My proposal is one partials/header.html and one footer.html, injected by build.mjs into every static and generated page, with the layout template using them too. One nav.js drives the drawer and the bag count. Landing.html wins, since it has the bag and the newer design. Index.html becomes a build-time copy of it, so they can't diverge. We also change cart, product, styleguide and the layout template.

**Priya:** I recommend phone one-time code first, because most Indian shoppers trust it and it suits mobile. Its risk is SMS cost, which is to be confirmed, plus fraud and abuse of the codes, so we need App Check and rate limits. Google sign-in comes second. It is free and quick, but it can't be the only option, because some shoppers won't use it. Email link comes third as a fallback and is cheap, but it is more likely to land in spam. Guests browse freely, but checkout requires sign-in, because carts, orders and refunds are tied to a uid. Brands stay invite-only. Raj approves, and a Cloud Function sets the role and brandId claims. Admins are set by a script, never in the browser. Existing accounts in the shared Firebase Auth keep their login. They become shoppers only when they first sign in to the new site, and nothing is touched in the old database. The account menu must show sign in or out, orders, profile, and a brand or admin link only for those roles. My decision for Raj is whether phone one-time code is allowed, given the SMS cost.

**Sofia:** My biggest problem is that the navigation points nowhere useful. On the home page, the Brands link and every brand card go only to a hash on the same page, and on the landing page the category list, the brand cards and the menu all go to hashes or product.html. So no real brand URL, /b/slug/, is linked anywhere. The category links on the home page are real anchors, but they point at pages that may not exist, because a category only gets a page with three or more products. New rules: every link is a plain anchor with a real href in the served HTML, and the drawer must be in the HTML too, just hidden visually. Use only /c/slug/, /b/slug/, and /brands/. Keep the header under about eight links. Link only categories that actually get built, and leave out the rest. Add a search form to /search/, with SearchAction on the home page, and breadcrumbs on every other page. Sign-in, account, cart and checkout need noindex, nofollow.

**Derek:** Thanks, everyone. Here is what we are doing. One header for every page, built from one shared partial that the build injects into every static and generated page, with one small script for the drawer and bag count. The landing page wins, and index.html becomes a build-time copy so they can never drift apart. On desktop it is one row: logo, Categories, Brands, New arrivals, a wide search field, then Account and Bag with its count. Categories opens a full-width panel as a disclosure, not an ARIA menu, with a hairline grid, red numerals and top brands. Only categories with three or more built products get links. The others show as plain "coming soon" text. On mobile we get logo, search, bag and menu, with a drawer from the right holding search first. Every link is a real anchor in the served HTML, targets are 44 pixels, focus stays visible, and motion respects the reduced-motion setting. For sign-in, this sprint builds the screens and the account menu with Google first. Phone codes wait for you, Raj, and no real accounts get written until the shop2 database exists. Email link and brand approval come later, as do search results and any extra pages. Raj, two questions. Do you accept the SMS cost for phone codes? And do you approve brands being invite-only, with you approving each one?

## Summary by Mark

### Decisions
- Every page gets one header from a shared partial injected by the build, with one small script for the drawer and bag count. The landing page wins; index.html becomes a build-time copy of it.
- Desktop header is one row: logo, Categories, Brands, New arrivals, a wide search field, then Account and Bag with count. Categories opens a full-width disclosure panel (not an ARIA menu) with a hairline grid, red numerals and top brands. Mobile shows logo, search, bag and menu, with a right-side drawer that has search first.
- Only categories with 3 or more built products get links; the rest show as plain 'coming soon' text. Every link is a real anchor, with 44 px targets, visible focus and reduced motion honoured.
- This sprint builds the sign-in screens and account menu with Google first. Phone codes wait for Raj to accept the SMS cost, and no real accounts are written until shop2 exists.
- Email link, brand approval and fuller search results come later. A minimal working search page is added now so the header's search box never leads to a missing page.

### Actions
- Diana: build the header and footer markup, styles and drawer script, keeping the red numerals, the big red 69 poster and the hairline grid; build the sign-in screen and account menu as UI only, Google first.
- Ethan: wire the shared header and footer into the build and convert every page (landing, cart, product, styleguide, layout template); make index.html a build-time copy of landing.html; add the minimal search page.
- Priya: write the authentication plan and the switched-off sign-in stub; never create or list real accounts.
- Sofia: write the navigation rules and the check script.
- Tess: test the result with keyboard only, 360 and 390 px, 200 percent zoom, a screen reader, and sign-in labels and errors.
- Raj: answer whether to accept the SMS cost for phone codes. Invite-only brands with Raj approving each was already approved on 6 Dec (D9).

_Discussion ended. 7 of 7 attendees spoke. Nobody was removed. Derek and Mark are proceeding with the changes._
