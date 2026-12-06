# Releases

| Date | Channel / version | What | QA sign-off | Owner OK | Rollback command |
|---|---|---|---|---|---|
| 2026-12-06 | preview `dev-test` (version f0e95ced379f9049), https://shop69-1--dev-test-pp4hba8c.web.app, expires 2026-12-07 | Pipeline test of current `dev` build (S1-05) | n/a (test) | n/a (not live) | none needed (preview only); `firebase hosting:channel:delete dev-test` |
| 2026-12-07 | channel dev-sprint2 (7 days) | Sprint 2 build: landing v1, landing/product/cart pages, pre-rendered sample catalog, 3D lab. SITE_ENV=preview (noindex, robots Disallow). | Tess smoke test: pass, no S1-S3 | Raj asked for the sprint 2 build; preview only, live untouched | delete the channel: firebase hosting:channel:delete dev-sprint2 --project shop69-1 |
| 2026-12-07 | channel dev-sprint2 (7 days, refreshed) | Header and menus redesign, bug fixes 005-012, sign-in screen UI. SITE_ENV=preview (noindex). | Tess: header pass with conditions, fixes re-tested | Raj asked for the redesign; preview only, live untouched | firebase hosting:channel:delete dev-sprint2 --project shop69-1 |
