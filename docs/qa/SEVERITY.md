# 69Shop.in Severity, Bug Reporting and Triage (S1-07, Tess and Bruno)

## 1. Severity definitions
| Sev | Meaning | Ecommerce examples |
|---|---|---|
| S1 Blocker | Blocks purchase, loses money or data, or a security/privacy breach. No workaround. | Cannot pay or checkout fails; customer charged but no order; duplicate charge; order total wrong or client can set price; shopper reads other users' orders or addresses; role escalation to admin; Razorpay secret exposed; brand edits another brand's products; site down or blank on mobile; live deploy of Coming Soon replaced without OK; webhook accepts unsigned requests |
| S2 Major | Core feature broken or badly degraded, workaround is hard or only some users hit it. | Filters or sort wrong; cart loses items on login; variant stock not decremented; brand cannot mark shipped; order not split by brand; sitemap or JSON-LD invalid; Lighthouse/CWV in Fail band; keyboard trap in checkout; broken on Samsung Internet or iPhone; legal page missing |
| S3 Minor | Feature works with a clear workaround, or affects a rare path. | Wrong empty-state text; filter not preserved on Back; missing alt on some images; slow admin list; layout glitch at 768; CWV above green but not failing |
| S4 Cosmetic | No functional impact. | Alignment off by few px; typo in non-legal copy; icon inconsistency; hover state missing |
Rules: any security or money-correctness defect is at least S1. Raise one level if it affects more than half of mobile users or a P0 test case. When unsure choose the higher level; Bruno can lower it with a note.

## 2. SLA to fix before launch (launch 23 Dec 2026)
| Sev | Acknowledge | Fix target | Gate rule |
|---|---|---|---|
| S1 | Bruno escalates to Derek immediately | Same day, work stops on other tasks | Must be 0 for G3 exit, G4, G5, G6 |
| S2 | Triaged within 4 h | Within 24 h, and before the next test pass | Must be 0 at G5 (owner may waive in writing) |
| S3 | Triaged same day | Before 22 Dec if capacity, else accepted by Derek | May ship, listed in release notes |
| S4 | Weekly batch | Post-launch backlog | May ship |
After feature freeze (19 Dec) only S1/S2 fixes are merged; S3 needs Derek's OK. Every fix is retested by Tess and verified and closed by Bruno.

## 3. Bug report template (GitHub Issue)
```
Title: [area] short symptom (e.g. [checkout] Pay button does nothing on iPhone Safari)
Labels: bug, severity-sN, area-x, owner label (derek|diana|dax|...)

**Environment**: preview URL, commit/build, device + browser + version, viewport, network profile, logged in as (role/account)
**Test case ID**: e.g. CHK-05
**Steps to reproduce**
1.
2.
3.
**Expected**
**Actual**
**Frequency**: always / sometimes (n of m)
**Evidence**: screenshot or video, console errors, network request (redact tokens), Firestore doc path
**Severity proposed**: S?  Reason:
**Likely cause / file:line** (Bruno)
**Workaround**:
**Regression?** (worked in build ...)
**Fix verified on**: preview URL, date, by
```
Never paste real card data, passwords, ID tokens or Razorpay secrets in an issue.

## 4. GitHub labels to create
| Group | Labels | Colour hint |
|---|---|---|
| Agent/owner | `derek`, `mark`, `diana`, `tess`, `dax`, `bruno`, `sofia`, `blake` | blue |
| Type | `bug` (plus `task`, `question`, `blocked` as needed) | `bug` red |
| Severity | `severity-s1` (dark red), `severity-s2` (orange), `severity-s3` (yellow), `severity-s4` (grey) | |
| Area | `area-catalog`, `area-brand`, `area-product`, `area-cart`, `area-auth`, `area-checkout`, `area-payments`, `area-orders`, `area-shipping`, `area-brand-dashboard`, `area-admin`, `area-seo`, `area-legal`, `area-3d`, `area-a11y`, `area-perf`, `area-rules`, `area-blog`, `area-design-system`, `area-deploy` | green |
| Status | `needs-repro`, `needs-owner-decision`, `ready-to-verify`, `regression`, `wontfix`, `duplicate` | purple |
Create with `gh label create <name> --color <hex>` (needs the owner's go-ahead for repo changes; Tess/Bruno do not create until approved).

## 5. Bruno's daily triage routine (before Mark's 10:00 IST report)
1. 09:00 list new/untriaged: `gh issue list --label bug --state open --search "no:label"` and issues without a `severity-*` label.
2. For each: reproduce on the latest preview, confirm or change severity, set area and owner label, link likely file/line, mark duplicates, add `needs-repro` if not reproducible (ask Tess, 24 h then close).
3. Escalate every S1 to Derek immediately with the issue link; ping Mark if it threatens a gate.
4. Check `ready-to-verify`: retest on the new preview, close if fixed, reopen with `regression` if not or if something else broke.
5. Check SLA breaches: S1 open > 1 day, S2 open > 24 h, S2/S3 stale > 3 days: nudge owner.
6. Update the bug list and send Mark the counts: open by severity (S1/S2/S3/S4), opened and closed in last 24 h, oldest open S1/S2, blocked items, gate at risk (yes/no).
7. At end of day confirm the next preview will include scheduled fixes and tell Tess which areas need a retest.
