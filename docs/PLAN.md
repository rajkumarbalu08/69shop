# 69Shop.in: Delivery Plan (Mark, PM)

Prepared 6 Dec 2026 (Sun). Launch Wed 23 Dec 2026. 17 days left, about 12 working-equivalent days if weekends are used lightly.
Design: HYBRID = Swiss Grid base + Atelier for brand/editorial surfaces + 3D Showroom for select hero moments only.
Model: brands-only marketplace. Payments + shipping built LAST. Deploys by Firebase CLI preview channels (Actions billing-locked). Live stays Coming Soon until owner OK.

## 1. Honest scope assessment

The full brief (design system, landing, catalog, brand pages, search, accounts, admin, payments, shipping, SEO, blog, 3D) is more than the team can build and harden in 17 days. The team is effectively one builder (Diana) plus Derek. Everything funnels through her. Recommended cuts:

| # | Cut / change | Why | Saves |
|---|---|---|---|
| C1 | **3D Showroom: ONE hero moment only (landing hero), lazy-loaded, static fallback.** No 3D on product/brand pages. | 3D is the largest unknown, hurts mid-range Android and Core Web Vitals. | 3-4 days |
| C2 | **Atelier only on brand page + 1 editorial template.** Everything else is Swiss Grid. | Two full systems = double QA. | 1-2 days |
| C3 | **Search = client-side filter + Firestore query by brand/category.** No Algolia/typo-tolerance. | Third-party search is a week of risk. | 2 days |
| C4 | **Accounts = Firebase Auth email/Google only, orders list basic.** No wishlists, reviews, address book v1 beyond checkout. | Not needed for launch. | 2 days |
| C5 | **Admin = brand onboarding + product CRUD + order view in a minimal form (or seeded via script/Firestore console for launch brands).** | Brands-only means few sellers at launch. | 2-3 days |
| C6 | **Shipping = flat rate or brand-ships-itself with manual tracking number. No live courier API.** Courier API is post-launch. | Courier APIs need KYC/contracts the owner may not have. | 2 days |
| C7 | **Payments = ONE gateway in test mode by 18 Dec, live keys on 21-22 Dec.** Marketplace split payouts (Razorpay Route etc.) are post-launch: collect to owner, settle brands manually at first. | Split payments need gateway KYC/approval lead time that can exceed 17 days. | 3+ days, big risk |
| C8 | **Blog = 4 posts at launch, not a full calendar.** | Content is parallel, low risk, but keep small. | n/a |
| C9 | **Launch with 3-5 real brands and about 30-60 products.** | Data entry and brand assets are owner-dependent. | n/a |

Fallback if payments are not approved by 19 Dec: launch as a **catalog + enquiry/"request to buy"** storefront and turn on checkout in week 2. Owner decides by 17 Dec (see section 7).

## 2. Day-by-day plan

Gate key: G1 plan sign-off, G2 design review (owner), G3 Tess pass 1, G4 Tess pass 2, G5 go/no-go (owner), G6 release.
Every day: Mark report 10:00 IST; Bruno triages; preview deploy by Dax when a build is stable.

| Date | Day | Focus | Owner agent | Deliverable | Gate |
|---|---|---|---|---|---|
| 7 Dec | Mon | Plan approval, GitHub board + milestones, design tokens, data model draft | Mark / Derek / Diana | Board live, tokens (Swiss base + Atelier accent set), Firestore schema + rules draft | G1 owner approves plan and cuts |
| 8 Dec | Tue | Design system v1 (type, grid, buttons, cards, nav), preview pipeline proven | Diana / Dax | Component sheet page; first preview channel URL; deploy runbook | Dax: preview deploys from CLI OK |
| 9 Dec | Wed | Landing page (Swiss shell, motion kept light), brand and product card | Diana | Landing on preview, reduced-motion respected | Tess smoke on landing |
| 10 Dec | Thu | Product page + cart screens (static data), 3D hero spike (time-boxed 4h) | Diana / Derek | Product + cart on preview; 3D go/no-go note | Sprint 1 review; 3D keep or cut |
| 11 Dec | Fri | Brand page (Atelier) + brand listing; seed data script | Diana / Derek | Brand page on preview; 3-5 brands, 30 products seeded | G2 owner reviews preview |
| 12 Dec | Sat | Catalog/category pages reading Firestore; search v1 | Diana / Derek | Catalog + filter working on preview | none (light day) |
| 13 Dec | Sun | Auth (sign in/up), account shell; SEO base (meta, sitemap, schema templates) | Derek / Sofia | Login works on preview; sitemap + JSON-LD templates | none |
| 14 Dec | Mon | Cart persistence, checkout UI (no payment), admin skeleton, blog template | Diana / Derek / Blake | Checkout screens; admin brand+product forms; blog template | Tess starts test plan |
| 15 Dec | Tue | Admin CRUD done; editorial template; first 2 blog drafts; payment gateway account/keys confirmed | Derek / Diana / Blake | Admin usable; owner supplies gateway keys | Payments prerequisites in hand (G-pay) |
| 16 Dec | Wed | Tess pass 1 (all non-payment flows); payments integration starts (test mode) | Tess / Derek | Pass 1 bug list; payment API/functions skeleton | G3 Tess pass 1 |
| 17 Dec | Thu | Payments: order create, verify webhook, order status; fix pass 1 bugs | Derek / Bruno / Diana | Test-mode payment end to end | Owner decides checkout vs enquiry fallback |
| 18 Dec | Fri | Shipping v1 (flat rate + manual tracking), order emails/confirmation; SEO pages and 4 blog posts | Derek / Sofia / Blake | Order -> confirmation flow; blog 4 posts | Payments test-mode complete |
| 19 Dec | Sat | Feature freeze. Tess pass 2 on full purchase flow. Perf and a11y audit | Tess / Sofia / Diana | Pass 2 report; Lighthouse + axe results | G4 Tess pass 2, FEATURE FREEZE |
| 20 Dec | Sun | Bug fixing only (Sev1/2). Rules/security review. Real-device Android test | Bruno / Diana / Derek | Open Sev1/2 = 0 target | none |
| 21 Dec | Mon | Retest, live payment keys swap on preview, one real Rs 1 order test, content proofread | Tess / Derek / Blake | Regression pass; live-mode smoke on preview | Release candidate (RC) tagged |
| 22 Dec | Tue | Final RC verify, rollback rehearsal, owner walkthrough, Coming Soon -> live runbook ready | Dax / Tess / Derek | Rollback tested; go/no-go pack | G5 owner go/no-go |
| 23 Dec | Wed | Launch: Dax releases to live (owner OK required), smoke test on live, monitoring | Dax / Tess / Mark | Live site, post-launch smoke report | G6 release |

Buffer: only 20-22 Dec, and it is mostly consumed by bug fixing. There is effectively no slack; this is why the cuts matter.

## 3. Dependency view

```
Owner approves plan (7 Dec)
  -> Tokens + schema (7) -> Design system (8) -> Landing (9) -> Product/cart (10) -> Brand page (11)
  -> Seed data + brand assets from owner (by 11)
        -> Catalog + search (12) -> Auth (13) -> Admin CRUD (14-15) -> Tess pass 1 (16)
  -> Dax preview pipeline (8) ---------------------------------------^ (every test needs a preview)
Payment gateway account + KYC (owner, START NOW) -> keys (15) -> payments (16-18) -> Tess pass 2 (19)
Shipping rules/rates decision (owner, by 14) -> shipping v1 (18)
Sofia: needs page templates (11-13) -> schema/sitemap (13) -> page SEO (18) -> audit (19)
Blake: needs blog template (14) -> 4 posts (15-18)
Bruno: needs Tess bug reports (16+) -> fixes by Diana/Derek -> retest by Tess (21)
Dax: needs RC (21) + owner OK (22) -> live release (23)
```

**Critical path:** Owner plan approval -> design system -> seeded catalog (11) -> checkout UI (14) -> payment gateway keys (15) -> payments (16-18) -> Tess pass 2 (19) -> bug fix (20-21) -> go/no-go (22) -> release (23).

Parallel but non-critical: SEO, blog, shipping v1, admin polish.

## 4. RACI (R responsible, A accountable, C consulted, I informed)

| Activity | Derek | Mark | Diana | Tess | Dax | Bruno | Sofia | Blake |
|---|---|---|---|---|---|---|---|---|
| Scope and cuts | A/R | C | C | I | I | I | I | I |
| Plan, board, daily report | C | A/R | I | I | I | I | I | I |
| Design system and pages | A | I | R | C | I | I | C | C |
| Data model, auth, admin, payments, shipping (backend) | A/R | I | C | C | C | I | I | I |
| 3D hero | A | I | R | C | I | I | C | I |
| Test plans and sign-off | C | I | I | A/R | I | C | I | I |
| Bug triage and verification | C | I | C | C | I | A/R | I | I |
| Preview deploys | C | I | I | I | A/R | I | I | I |
| Live release and rollback | A (go/no-go) | C | I | C | R | I | I | I |
| SEO, speed, schema | C | I | C | C | I | I | A/R | C |
| Blog content | C | I | C | I | I | I | C | A/R |
| Firebase config, rules, workflows | A/R | I | I | I | C | I | I | I |
| Owner decisions and live OK | I | R (raises) | I | I | I | I | I | I |

The owner is accountable for the live OK and for all decisions in section 7.

## 5. QA / release gate checklist

Rule: nothing ships without Tess sign-off on a preview URL. Never deploy live without explicit owner OK.

**Every preview (Dax + Tess smoke)**
- [ ] `npm run build` clean; preview channel URL posted on the issue
- [ ] No console errors; no secrets or test keys in `dist/`
- [ ] Tess smoke: landing, catalog, product, cart load on mobile width

**G3 Tess pass 1 (16 Dec)**
- [ ] Browse, search, filter, brand page, product page, cart, account sign-in/out, admin CRUD
- [ ] Responsive: 360, 390, 768, 1280
- [ ] Reduced-motion on: no scroll-jacking, content readable
- [ ] Zero open Sev1; Sev2 each has an owner and date

**G4 Tess pass 2 (19 Dec)**
- [ ] Full purchase: add to cart, checkout, pay (test), order record, confirmation, shipping/tracking shown
- [ ] Failed/cancelled payment and duplicate-click handled; order not double-created
- [ ] Webhook signature verified; amounts computed server-side, not trusted from the client
- [ ] Firestore rules reviewed: users read own orders only; only verified brands write own products; no public writes
- [ ] Lighthouse mobile: Performance >= 85 on landing and product, LCP < 2.5s, CLS < 0.1, INP < 200ms
- [ ] WCAG AA: axe clean, keyboard path through checkout, contrast, focus visible, alt text
- [ ] Real mid-range Android test (hero 3D falls back gracefully)
- [ ] SEO: titles, meta, canonical, sitemap.xml, robots.txt, Product + Organization JSON-LD, 404 page
- [ ] Legal pages present: terms, privacy, returns/refund, shipping policy, contact, seller (brand) terms

**G5 Go/no-go (22 Dec)**
- [ ] Open Sev1 = 0, Sev2 = 0 (or owner accepts in writing), Sev3 listed
- [ ] RC tagged; live payment keys tested with a real low-value order and refund
- [ ] Rollback rehearsed by Dax (previous Coming Soon release restorable in under 10 minutes)
- [ ] Domain/DNS and SSL confirmed; owner walkthrough done
- [ ] Monitoring: owner knows where orders and errors appear

**G6 Release (23 Dec)**
- [ ] Owner gives explicit OK in writing; Dax deploys with Firebase CLI
- [ ] Live smoke by Tess within 15 minutes; Dax on standby 24h

## 6. Sprint 1 (7-10 Dec): tasks and estimates

Capacity is about 6 productive hours per agent per day. Diana is the bottleneck: 24h available, 21h planned.

| ID | Task | Owner | Est | Day | Done when |
|---|---|---|---|---|---|
| S1-01 | Create GitHub board, labels per agent, milestones per phase, issues for sprint 1 | Mark | 2h | 7 | Board live, all issues labelled |
| S1-02 | Obtain owner approval of plan and cuts C1-C9 | Mark | 1h | 7 | Written OK from owner |
| S1-03 | Design tokens: colour (Swiss neutral base + Atelier accent), type scale, 8px grid, motion rules | Diana | 4h | 7 | `tokens.css` reviewed by Derek |
| S1-04 | Firestore data model (brands, products, orders, users) + draft security rules | Derek | 4h | 7 | Doc + rules draft in repo |
| S1-05 | Preview pipeline: `firebase hosting:channel:deploy` runbook, test deploy, expiry policy | Dax | 3h | 7-8 | Preview URL for current build |
| S1-06 | Design system v1: layout grid, nav, footer, buttons, inputs, brand card, product card | Diana | 7h | 8 | Component sheet on preview |
| S1-07 | Test plan v1 and device list; define Sev1-4 definitions with Bruno | Tess / Bruno | 3h | 8 | Doc in repo |
| S1-08 | Landing page: Swiss shell, hero (static first), featured brands, editorial strip | Diana | 8h | 9 | On preview, reduced-motion OK |
| S1-09 | Seed script design + brand data template for the owner to fill | Derek | 3h | 9 | Template sent to owner |
| S1-10 | Tess smoke test on landing; Bruno logs bugs | Tess / Bruno | 2h | 9 | Report on issues |
| S1-11 | Product page + cart screens with static data | Diana | 6h | 10 | On preview |
| S1-12 | 3D hero spike: one model, lazy loaded, measure on mid-range Android; go/no-go | Derek | 4h | 10 | Note with fps/LCP numbers |
| S1-13 | SEO plan: URL structure, meta templates, schema list | Sofia | 3h | 8-9 | Doc reviewed by Derek |
| S1-14 | Blog plan: 4 launch topics, voice, post template brief | Blake | 3h | 8-9 | Topics approved by owner |
| S1-15 | Sprint 1 review and Sprint 2 plan | Mark / Derek | 1h | 10 | Report to owner |

Sprint 1 exit: design system, landing, product and cart on a preview URL, Firestore model agreed, 3D decision made.

## 7. Decisions and inputs needed from the owner

1. Approve this plan and cuts C1-C9 (by 7 Dec).
2. **Start payment gateway signup and KYC today** (Razorpay/Cashfree/PhonePe). Approval can take days. Choose gateway by 8 Dec. Split payouts are not in scope for launch.
3. Shipping approach for launch (flat rate, or brand ships itself) by 14 Dec.
4. Launch brands: 3-5 names with logos, descriptions, product photos, prices, stock by 11 Dec.
5. Legal text (terms, privacy, returns) owner or counsel by 15 Dec. GST and business details for invoices.
6. Domain/DNS access for 69shop.in by 20 Dec.
7. By 17 Dec: if payment is not approved, launch as catalog + enquiry and enable checkout later? Yes/no.
8. Owner availability for design review on 11 Dec and go/no-go on 22 Dec.

## 8. Top risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Payment gateway KYC/approval slow | High | Critical | Start today; test mode works without approval; enquiry fallback |
| Single builder bottleneck (Diana + Derek) | High | High | Cuts C1-C5; freeze 19 Dec; no new features after |
| Owner brand content late | Medium | High | Placeholder seed data; real data by 11 Dec |
| 3D/animation hurts performance | Medium | Medium | One hero only, lazy, static fallback, kill switch |
| No CI (billing lock) means manual deploys | Certain | Low | Dax runbook; checklist in section 5 |
| Late bugs after freeze | High | High | Bruno triage daily from 16 Dec; Sev1/2 only after 19 Dec |
