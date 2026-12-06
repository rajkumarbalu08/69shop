# 69Shop.in Test Plan v1 (S1-07, Tess and Bruno, 8 Dec 2026)

Launch 23 Dec 2026. Source of truth: PROJECT.md, SCOPE.md (Must list), DECISIONS.md (D3 pre-render, D5 3D, D6 rules), DATA-MODEL.md.
Priority: P0 blocks purchase or security, P1 core, P2 secondary. Severity rules are in SEVERITY.md; devices in DEVICES.md; rules tests in RULES-TESTS.md.

## 1. Scope
In: every SCOPE.md Must item, plus the 3D fallback (Should, tested only if it ships). Out: Won't items (returns portal, payouts, multi-currency, apps). Should items (wishlist, blog, search box, emails, onboarding form) get a smoke test only if shipped by 16 Dec.
Environment: Firebase preview channels only (never live). Razorpay test mode. Test accounts: shopperA, shopperB, brandX, brandY, admin, plus a pending brand Z. Seed: 5+ brands, 40+ products, includes one out-of-stock variant, one draft product, one suspended brand.

## 2. Test levels
| Level | What | Who | When |
|---|---|---|---|
| L1 Static/build | build.mjs output, HTML validity, links, sitemap, JSON-LD parse, no secrets in dist | Tess (curl, scripts) | each preview |
| L2 Rules/unit | Firestore + Storage rules via emulator (38 cases in DATA-MODEL s6), Function logic (totals, split, signature) | Tess | before 19 Dec |
| L3 Functional (manual) | Cases below on preview, per role | Tess | Pass 1 (16 Dec), Pass 2 (19 Dec) |
| L4 E2E purchase | Cart to paid order to brand ships, test mode, then one real Rs 1 order on 21 Dec | Tess + Derek | 17-21 Dec |
| L5 Non-functional | Lighthouse, axe, keyboard, reduced-motion, network throttling, real devices | Tess + Diana | 19-20 Dec |
| L6 Regression/smoke | Smoke list (P0 cases) on every preview, full regression on RC | Tess | daily, 21-22 Dec |
| L7 Exploratory/abuse | Tampering (price, qty, claims), double submit, back button, expired session | Tess | Pass 2 |

## 3. Entry and exit criteria
Entry (per pass): build deployed to a preview URL; Dax posted URL and commit; seed data loaded; known-issues list updated; test accounts work.
Exit Pass 1 (G3): all non-payment P0/P1 cases executed; 0 open S1; S2 each have owner and fix date.
Exit Pass 2 / RC (G4, G5): 100% P0 and P1 executed; 0 open S1 and S2; open S3 accepted in writing by Derek; S4 listed; Lighthouse and a11y budgets met (DEVICES.md); rules tests all green; written PASS from Tess.
Suspend testing if: preview down, login broken for all, or build fails smoke.

## 4. Test cases
Format: ID | Steps | Expected | Pri. Data: shopperA unless stated.

### 4.1 Browse / catalog (CAT)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| CAT-01 | Open `/c/<category>/` at 360px | Server-rendered grid with names, prices in Rs, images; no console errors | P0 |
| CAT-02 | Filter by brand, then category, then price range | Count and grid update client-side; filters combine (AND); URL or state reflects filters | P1 |
| CAT-03 | Sort price low-high, high-low, newest | Order correct; ties stable | P1 |
| CAT-04 | Apply filter with zero matches | Empty state with "clear filters"; no blank page | P1 |
| CAT-05 | Reload with filters applied / use Back | Filters preserved or reset predictably; no broken state | P2 |
| CAT-06 | Draft product, suspended-brand product in catalog | Not listed anywhere (grid, sitemap, search) | P0 |
| CAT-07 | Price display | Integer paise shown as Rs with correct formatting, MRP struck through, discount % correct | P0 |
| CAT-08 | Slow 3G load, scroll | Images lazy load, no layout shift, grid usable before JS finishes | P1 |
| CAT-09 | Keyboard only | All filters, sort, cards reachable; visible focus; no trap | P1 |
| CAT-10 | Landing: featured list from `featured/home` | Shows admin-chosen items; removed items disappear | P1 |

### 4.2 Brand directory and brand page (BRD)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| BRD-01 | Open `/brands/` | Lists only active brands; pending and suspended absent | P0 |
| BRD-02 | Open `/brands/<slug>/` | Story, hero, logo, product grid of that brand only; Atelier surface | P1 |
| BRD-03 | Open slug of suspended/pending/unknown brand | 404 page (not blank, not stale data) | P0 |
| BRD-04 | Page source via curl | Title, h1, canonical, OG, Organization + BreadcrumbList JSON-LD present; no gstin/ownerUid | P0 |
| BRD-05 | reduced-motion on | Reveal animations off or instant | P1 |
| BRD-06 | Brand with 0 active products | Graceful empty state | P2 |
| BRD-07 | Long story / long name at 360px | No overflow or clipping | P2 |

### 4.3 Product page (PDP)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| PDP-01 | Open `/p/<brand>/<slug>/` | Gallery, name, price, MRP, brand link, description render server-side | P0 |
| PDP-02 | Select size/variant | Price/stock update; unavailable sizes disabled with label | P0 |
| PDP-03 | Add to cart without selecting variant | Blocked with clear message | P0 |
| PDP-04 | Add out-of-stock variant | Button disabled / "Sold out"; cannot be forced via DOM edit | P0 |
| PDP-05 | Live price/stock differs from snapshot (change price in Firestore) | Client shows live price; cart uses live price | P0 |
| PDP-06 | Gallery: swipe, thumbnails, keyboard arrows, alt text | Works; alt present | P1 |
| PDP-07 | JSON-LD Product (name, image, offers price INR, availability), BreadcrumbList | Valid in Rich Results test; price matches page | P0 |
| PDP-08 | Brand link | Goes to correct brand page | P2 |
| PDP-09 | Draft or deleted product URL | 404 | P0 |
| PDP-10 | 360px: sticky add-to-cart, no horizontal scroll | OK | P1 |

### 4.4 Cart (CRT)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| CRT-01 | Anon adds 2 items, reload | Cart persists (localStorage) | P0 |
| CRT-02 | Change qty, remove item | Totals recalc; qty min 1; max limited by stock | P0 |
| CRT-03 | Anon cart then log in (existing cart in Firestore) | Merge without duplicates; qty not doubled wrongly | P0 |
| CRT-04 | Log in on second browser | Same cart synced | P1 |
| CRT-05 | Logout | Local cart policy followed; no previous user's cart leaks to next user on same browser | P0 |
| CRT-06 | Item price or stock changed or product drafted after adding | Cart flags/updates; checkout uses current price | P0 |
| CRT-07 | Qty 0, negative, 9999, non-numeric via input/devtools | Rejected or clamped | P1 |
| CRT-08 | 51+ lines | Blocked gracefully (rules limit 50) | P2 |
| CRT-09 | Empty cart page | Empty state with link to catalog | P2 |
| CRT-10 | Items from 2 brands | Grouped or labelled by brand; shipping per brand shown | P1 |

### 4.5 Auth and roles (AUT)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| AUT-01 | Sign up email+password valid | Account created, `users/{uid}` role shopper, signed in | P0 |
| AUT-02 | Sign up with existing email, weak password, bad email | Clear errors, no account | P0 |
| AUT-03 | Log in wrong password; reset password flow | Generic error; reset email sent | P1 |
| AUT-04 | Google sign-in new and returning user | Works, role shopper, no duplicate user | P0 |
| AUT-05 | Shopper opens `/brand-admin` and `/admin` | Denied/redirect; no data shown; Firestore reads fail | P0 |
| AUT-06 | brandX opens `/admin` | Denied | P0 |
| AUT-07 | Brand user sees only own brand products/orders | Verified against brandY data | P0 |
| AUT-08 | Admin opens `/admin` | Allowed | P0 |
| AUT-09 | Tamper: set `users/A.role=admin` from console | DENY (rules case 15) | P0 |
| AUT-10 | Role claim change, user not refreshed | After token refresh new role applies; no stale elevated access after downgrade | P1 |
| AUT-11 | Suspended brand user tries to write | Denied (see DATA-MODEL s7 gap) | P0 |
| AUT-12 | Session expiry / logout in another tab | Protected pages re-require login | P1 |
| AUT-13 | Private pages (`/cart`, `/checkout`, `/account`, `/admin`) | `noindex` meta, absent from sitemap | P1 |

### 4.6 Checkout and payment, Razorpay test mode (CHK)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| CHK-01 | Logged-out user clicks checkout | Prompted to log in, cart kept, returns to checkout | P0 |
| CHK-02 | Address validation: blank, bad PIN (not 6 digits), bad phone (10 digits, starts 6-9) | Inline errors, accessible | P0 |
| CHK-03 | Summary shows items, per-brand shipping, total | Matches server-computed total | P0 |
| CHK-04 | Pay with test card success | Razorpay opens, success; webhook marks checkout paid; confirmation page; cart emptied | P0 |
| CHK-05 | Payment failure card; user cancels modal | Checkout `failed` or open; no order created; cart intact; retry possible | P0 |
| CHK-06 | Close tab after paying, before redirect | Order still created by webhook; visible in history | P0 |
| CHK-07 | Webhook replay (same event twice) | Idempotent: no duplicate orders, stock decremented once | P0 |
| CHK-08 | Webhook with bad signature | Rejected 4xx; no state change | P0 |
| CHK-09 | Tamper amount/price in client request | Function recomputes from Firestore; tampered value ignored | P0 |
| CHK-10 | Double click Pay / two tabs | One checkout, one charge | P0 |
| CHK-11 | Last unit bought by two users | One succeeds; other gets clear failure and refund/hold path | P0 |
| CHK-12 | Price changed between cart and pay | User sees updated total before paying | P1 |
| CHK-13 | Payment page secrets | No Razorpay secret in dist or network; only key id | P0 |
| CHK-14 | UPI and netbanking test paths | Succeed/fail handled | P1 |
| CHK-15 | COD (only if owner enables) | Order `placed`, no payment record; limits applied | P1 |
| CHK-16 | Fallback mode (enquiry) if enabled 17 Dec | Enquiry captured, no payment UI | P1 |

### 4.7 Order split per brand (ORD)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| ORD-01 | Checkout with items from brand X and Y | Exactly 2 `orders` docs, same checkoutId, correct brandId, items split correctly | P0 |
| ORD-02 | Sum check | Sum of order totals (items+shipping) = amount paid; paise integers | P0 |
| ORD-03 | Single-brand cart | 1 order | P0 |
| ORD-04 | Order items snapshot | Name/price copied; later price edit does not change old order | P0 |
| ORD-05 | Stock after paid | Variant stock decremented once per qty | P0 |
| ORD-06 | Shopper history | Sees own orders grouped by checkout; not B's | P0 |
| ORD-07 | brandX orders list | Only brandX orders; not Y (rules 24-25) | P0 |
| ORD-08 | brandX marks packed then shipped with tracking | Status updates; shopper sees tracking | P0 |
| ORD-09 | brandX tries delivered, or edits total/items | DENY | P0 |
| ORD-10 | Shipping charge per brand (flat rate) | Matches configured rule, free threshold if set | P1 |
| ORD-11 | Cancel/refund by admin | Status cancelled; stock/refund policy as defined | P1 |
| ORD-12 | Confirmation email (if shipped) | Sent once, correct content | P2 |

### 4.8 Brand dashboard (BDB)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| BDB-01 | Create product (name, price, stock, images) | Saved as draft, validations for paise int, mrp >= price | P0 |
| BDB-02 | Edit price/stock | Saved; reflected live on PDP | P0 |
| BDB-03 | Try float/negative/huge price, blank name | Rejected | P0 |
| BDB-04 | Upload image: jpg/webp OK; pdf, exe, >2 MB | Only images <= 2 MB accepted, stored under `brands/{brandId}/` | P0 |
| BDB-05 | Activate product | Visible after next export+build (D3) and live price read; documented lag | P1 |
| BDB-06 | Change brandId or other brand's product via console | DENY | P0 |
| BDB-07 | Orders list, mark shipped with tracking | OK; invalid/empty tracking rejected | P0 |
| BDB-08 | Brand pending (not approved) logs in | Cannot publish products | P0 |
| BDB-09 | Mobile 360px dashboard | Usable | P2 |

### 4.9 Admin (ADM)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| ADM-01 | Approve pending brand | status active; brand appears after export+build | P0 |
| ADM-02 | Suspend brand | Brand and products hidden; brand user blocked from writes | P0 |
| ADM-03 | View all orders | All visible, filter by brand/status | P1 |
| ADM-04 | Edit homepage featured list | Saved; landing reflects | P1 |
| ADM-05 | Non-admin attempts admin writes | DENY | P0 |
| ADM-06 | Admin actions audit | Action shown or logged (note if absent) | P2 |
| ADM-07 | Create brand account (invite-only) | Role claim set, user can log in as brand | P0 |

### 4.10 SEO and legal pages (SEO)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| SEO-01 | curl `/sitemap.xml` | Lists home, brands, products, categories, static pages; only active; absolute https URLs; no private pages | P0 |
| SEO-02 | curl `/robots.txt` | Allows crawl, links sitemap, disallows private paths; on preview stays noindex | P0 |
| SEO-03 | Each page type via curl | Unique title (<=60) and meta description, one h1, canonical, OG/Twitter tags | P0 |
| SEO-04 | JSON-LD Product, Organization, BreadcrumbList | Parse, validate, match visible data | P0 |
| SEO-05 | About, Contact, Shipping and returns, Privacy, Terms, Seller terms | All exist, linked from footer, real owner/legal text (no lorem), reachable at 360px | P0 |
| SEO-06 | Contact form or email | Works or shows valid address | P1 |
| SEO-07 | 404 page, trailing slash, non-slash URL | Branded 404; consistent redirect to trailing slash | P1 |
| SEO-08 | Broken link and image crawl | 0 broken internal links | P1 |
| SEO-09 | Coming Soon live site | Live URL still serves Coming Soon until G6 | P0 |
| SEO-10 | Footer legal: GST/business details, grievance contact | Present (India e-commerce requirement, owner confirms) | P1 |

### 4.11 3D fallback (3D) (only if Showroom ships, D5)
| ID | Steps | Expected | Pri |
|---|---|---|---|
| 3D-01 | Load any non-showroom page, check network | No three.js bytes | P0 |
| 3D-02 | Mobile (<1024px) open showroom/hero product | Poster image + normal gallery; no 3D requests | P0 |
| 3D-03 | Desktop with reduced-motion, saveData, deviceMemory<4 | Poster only | P1 |
| 3D-04 | Block GLB (offline/404) and throttle > 5 s | Fallback to poster, no console crash; buying unaffected | P0 |
| 3D-05 | Desktop normal: click "View in 3D" | Loads on intent, model fades in, <= 1.5 MB, 30 fps cap, pauses off-screen/hidden tab | P1 |
| 3D-06 | LCP element on 3D pages | Poster, LCP not blocked | P1 |
| 3D-07 | Lighthouse mobile run with 3D disabled | Meets budget | P0 |
| 3D-08 | Add to cart from 3D page | Works identically | P1 |

## 5. Release gates checklist (PLAN.md G1-G6)
- [ ] **G1 Plan sign-off (7 Dec)**: owner approved plan and cuts C1-C9; board and milestones live.
- [ ] **G2 Design review (11 Dec, owner)**: owner reviewed landing, brand, product, cart on preview; changes logged as issues.
- [ ] **G3 Tess pass 1 (16 Dec)**: all non-payment P0/P1 cases run; 0 open S1; bug list published; 16 Dec scope check (drop Should if Must browse/product/cart not done).
- [ ] **G4 Tess pass 2 (19 Dec, feature freeze)**: full purchase flow incl. split orders, rules tests green, Lighthouse and axe results, abuse cases run; payments e2e in test mode (else fallback decided).
- [ ] **G5 Go/no-go (22 Dec, owner)**: S1 = 0, S2 = 0; RC tagged; Rs 1 real order passed; regression pass; rollback rehearsed; legal pages populated; Tess written PASS/FAIL; owner OK recorded.
- [ ] **G6 Release (23 Dec)**: Dax releases with explicit owner OK; live smoke by Tess (home, brand, product, cart, test order or Rs 1 order, sitemap, robots); monitoring on; post-launch smoke report.

## 6. Sign-off template
`Release: <tag> | Preview: <url> | Date | Cases run/pass/fail | Open S1/S2/S3/S4 | Budgets met Y/N | Verdict PASS/FAIL | Conditions`
No sign-off, no deploy.
