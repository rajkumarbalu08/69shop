# 69Shop.in: Project Brief (single source of truth)

**What:** a curated **brands-only marketplace** for India. Only verified brands sell here (no individual sellers).
**Launch:** **23 Dec 2026** (hard date). Payments and shipping integrations are built **last** before launch.
**Live now:** a "Coming Soon" page only. The first storefront draft lives on branch `rebuild-v2` (untested, reference only).

## Stack and hosting
- Static ES-module front end in `src/`, copied to `dist/` by `npm run build` (`scripts/build.mjs`). No bundler (the disk is small).
- Firebase project `shop69-1`: Hosting, Auth, Firestore. `firebase.json` / `.firebaserc` / workflows are not to be changed without Derek's approval.
- GitHub Actions is **blocked by a GitHub billing lock**, so deploys use the Firebase CLI: `firebase hosting:channel:deploy <name>` for previews.

## Design direction (decided by the owner, 6 Dec 2026)
A hybrid. **Swiss Grid** is the base of the whole site and every checkout screen: white and near-black, hairlines, giant numerals, one red accent, hard-cut transitions, fast. **Atelier** is used on brand pages, the journal and editorial strips: cream, serif italic, slow reveals. **3D Showroom** is used only for hero moments, lazy-loaded, desktop only, with a still image fallback. **Light-only** at launch. The Not Enough site is a reference for motion craft only, not for the colour scheme. Tokens are in `docs/DESIGN-TOKENS.md`. Respect `prefers-reduced-motion` and stay fast on mid-range Android.

## Non-negotiable rules
1. **Never deploy to `live` without the owner's explicit OK.** Use preview channels. Live = Coming Soon until sign-off.
2. Nothing ships without Tess's (QA) sign-off on a preview URL.
3. Every task and bug is a GitHub Issue with an owner label (`derek`, `mark`, `diana`, `tess`, `dax`, `bruno`, `sofia`, `blake`).
4. Decisions are discussed with the owner **before** the next phase starts. Ask, do not assume.
5. Mobile first. Accessible (WCAG AA). Core Web Vitals green.

## Team (invoke by name)
| Name | Role | Use when |
|---|---|---|
| **Derek** | Project Lead | scope, priorities, trade-offs, go/no-go |
| **Mark** | Project Manager | plan, board, daily 10:00 IST report |
| **Diana** | UI/UX Developer | design system, pages, animation |
| **Tess** | QA Tester | test plans, sign-off |
| **Dax** | Deployment Manager | previews, releases, rollback, domain |
| **Bruno** | Bug Tracker | triage, severity, verify fixes |
| **Sofia** | SEO Builder | meta, schema, sitemap, speed |
| **Blake** | Blog Manager | content calendar, posts |
| **Ethan** | Senior Full-Stack Engineer | build pipeline, pre-render, pages, integration |
| **Priya** | Senior Backend + Payments Engineer | Functions, Razorpay, rules, security |
| **Kai** | Senior Creative + 3D Developer | 3D showroom, motion, transitions |

## Milestones (today = 6 Dec 2026)
| Dates | Phase | Gate |
|---|---|---|
| 6-8 Dec | Discovery: owner picks design direction (PDF) and approves plan | Owner sign-off |
| 8-11 Dec | Design system + landing + brand/product/cart screens | Owner reviews preview |
| 11-16 Dec | Build catalog, brand pages, search, accounts, admin | Tess pass 1 |
| 16-19 Dec | Payments + shipping integration (last), SEO + blog seeded | Tess pass 2 |
| 19-22 Dec | Hardening: QA, bugs, speed, accessibility, rules | Owner go/no-go |
| **23 Dec** | **Launch** | Dax releases to live |
