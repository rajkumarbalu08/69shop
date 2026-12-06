# Sprint 2 kickoff

- Room: Standup Room
- Project: 69Shop
- Started: 2026-12-06T19:16:00Z (times in this first meeting are approximate; entries were logged in the order they arrived)
- Status: ended
- Attendees: Mark, Derek, Diana, Ethan, Priya, Tess, Kai
- Time limit: 150 seconds each. Nobody was removed.

**Topic:** What each person delivers next, the new shop2 database, and what could stop us launching on 23 Dec.

## Transcript

**Mark:** Good morning everyone, thanks for joining the Sprint 2 kickoff. We have seventeen days to launch on 23 December, and almost no slack. The biggest risk is payments. The gateway KYC can take days, and everything from 16 to 19 December depends on those keys. Today I need the owner's gateway signup confirmed, Derek to sign off the shop2 database, and everyone to tell me their blockers.

**Tess:** First I'll run the build checks and rules tests, then the purchase path on a preview: cart, checkout in Razorpay test mode, and the split into one order per brand. Nothing has run in a real browser yet, so that's my biggest worry. With no CI, I need Dax to post a preview URL and commit each time, plus seed data and working test accounts. I also need a real Android phone and an iPhone before I can sign anything off. Payments or any open blocker S1 or S2 bug stops launch.

**Kai:** On Thursday the 10th I'll run a four-hour spike: one model, lazy loaded, measured on a throttled mid-range Android profile, with fps and LCP numbers and a poster image as the LCP element. To make that a fair go/no-go, I need one real model by Wednesday night, a GLB under 1.5 megabytes, plus the brand catalog confirmed, so I know which hero product to show. Without those, I'm testing a stand-in, and the result won't count. If it misses the numbers, I cut it.

**Diana:** Next up is the landing page on the Swiss shell, then the product and cart screens, all on preview with reduced motion respected. My biggest worry is that nobody has opened the design system at 360 pixels in a real browser, and I'm effectively your only builder, so a mobile layout surprise could eat our buffer days. Tess, I need you to run an early smoke test on the styleguide at 360 pixels on a real Android phone, before I build on top of it.

**Priya:** My first deliverable is the checkout and Razorpay webhook functions, built against shop2 and a test gateway, so we can run a full paid-order flow before we have keys. The biggest risk is data safety. Every function and script must name shop2 explicitly, because one missed argument silently writes into the old platform's default database, whose rules we can't see. Close behind is Razorpay verification, which could slip past launch on 23 December.

**Ethan:** This week I'm rewriting build.mjs from a plain copy into a real pre-renderer. First deliverable is a working slice by Friday: product, brand and category pages from a sample catalog file, with canonical tags, structured data and a sitemap, all checked with curl. The main risk is that no real catalog exists yet. If brands and products don't arrive by the tenth, we'd be testing on fake data, so I'll seed two clearly marked sample brands.

**Derek:** Today I'm holding scope to the Must list and dropping every Should if we miss the 16 December checkpoint, starting with 3D. Our new data lives only in the named database shop2, and Dax deploys rules and indexes only to shop2. What I will not allow is anything touching the old default database, because it holds a previous platform's live customer data. The biggest launch risk is payment approval, so start that KYC now.

## Summary by Mark (corrected by the owner's assistant: gateway verification is the owner's step, and seed data/test accounts are not yet assigned)

### Decisions
- Scope is held to the Must list. Every Should item is dropped if the 16 Dec checkpoint is missed, starting with 3D.
- All new data lives only in the separate database shop2, confirmed by the owner today. Rules and indexes deploy only to shop2. Nothing may touch the old default database.
- Every function and script names shop2 explicitly.
- Payments, or any open S1 or S2 bug, stops launch.
- 3D gets a four-hour spike on Thursday 10 Dec and is cut if it misses the fps and LCP numbers or the inputs do not arrive.

### Actions
- Owner: start Razorpay verification tomorrow (7 Dec).
- Derek: record the shop2 decision (D12) as confirmed.
- Priya: checkout and Razorpay webhook functions against shop2 and a test gateway.
- Ethan: first pre-render slice by Friday; seed two marked sample brands if real data has not arrived by the 10th.
- Kai: four-hour 3D spike on Thursday 10 Dec (needs a real GLB under 1.5 MB by Wednesday night and the confirmed catalog).
- Dax: preview URL and commit for every build; deploy rules and indexes only to shop2.
- Tess: smoke-test the style guide at 360 px on a real Android phone (needs a real Android phone and an iPhone). Seed data and test accounts requested, not yet assigned.
- Diana: landing page, then product and cart screens.
