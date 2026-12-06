# 69Shop sign-in and accounts plan

Owner: Priya. Status: PLAN plus a disabled code scaffold (`src/js/auth.js`). Nothing is deployed, nothing has touched Firebase Auth or any database. Reads with: OWNER-DIRECTIVES.md, DATA-MODEL.md, DECISIONS.md D9 and D12, PAYMENTS.md, firestore.rules.

## 1. Goals
- Guests browse everything; checkout needs sign-in because carts and orders belong to a uid.
- Simple, trusted sign-in for Indian shoppers; brands are invite-only (D9); admins are set only by Raj's script.
- Zero harm to the shared Firebase project `shop69-1`: its Auth users belong to a live older platform.
- All 69Shop data lives only in Firestore database `shop2` (D12, directive 4).

## 2. Methods and order
| Order | Method | Status | Notes |
|---|---|---|---|
| 1 | Google | BUILT as disabled stub and screens this sprint; live only after the gate | No SMS cost. |
| 2 | Phone one-time code | HELD until Raj accepts SMS cost | Preferred first for India by intent; needs billing/SMS pricing and abuse controls. |
| 3 | Email link | LATER | Passwordless; needs support email and a sender. |
| n/a | Brand approval flow | LATER | See 3.2. |
Not planned: passwords (reset, breach and support burden).

## 3. Flows
### 3.1 Guest to sign in to checkout
1. Guest browses and may keep a local cart (device storage only, no server write).
2. Checkout press: if `SHOP_AUTH.state == 'out'`, show sign-in; after success return to checkout.
3. First sign-in creates `users/{uid}` in shop2 (role `shopper`). Local cart is merged into `carts/{uid}`.
4. Checkout function (PAYMENTS.md) requires `request.auth`; orders store the uid.
### 3.2 Brand invite acceptance
1. Admin (Raj) creates the brand doc (status `pending`) and records the invitee email. No Auth user is created by anyone.
2. Invitee receives a link to the site, signs in with the SAME verified email (Google or email link).
3. A Cloud Function `acceptBrandInvite` (callable, App Check required) checks: the token email is verified and equals the invite, invite unexpired and unused, brand exists. Then it sets custom claims `role=brand`, `brandId`, stores `ownerUid`, marks invite used (transaction, shop2 only).
4. Client refreshes the ID token (`getIdToken(true)`); header becomes brand.
5. Raj approves (status `active`) before products show publicly. Policy for who may be invited: Raj to decide.
### 3.3 Admin claim script
- A Node script run by Raj on his own machine with his own credentials, never in a browser, never in CI. It takes one uid or verified email and sets `role=admin` for that single user (merging existing claims). It prints before and after, requires typing the email to confirm, has `--emulator` default and an explicit `--project` flag for real use. Not written yet; it is a gated deliverable.
- Admin claim removal uses the same script. Number of admins kept minimal.
### 3.4 Existing old-platform accounts
They keep their login. On first sign-in to the new site, an account with no claims is a shopper; we create `users/{uid}` in shop2 only. We never read, list, edit or migrate the old data. Risk: an old account may already carry custom claims from the old platform (see 7).

## 4. Data written (shop2)
`users/{uid}` per DATA-MODEL.md: `email`, `name`, `role` (informational mirror), `brandId?`, `createdAt`.
| Field | Written by | Rule today |
|---|---|---|
| create doc | the user, once, role must be `shopper` | allowed with keys limited to email,name,role,createdAt |
| `name` | owner (<=100 chars) or admin | allowed |
| `email`, `role`, `brandId` | admin or Cloud Function (Admin SDK) only | client cannot change |
| delete | admin or deletion Function | clients denied |
Authorisation never reads `users`; rules use token claims only.

## 5. Gaps in firestore.rules for users/{uid} (not edited; for Derek and Priya's next rules pass)
1. `email` is not checked against `request.auth.token.email`, so a user can store any email string. Add `== request.auth.token.email` (and require `email_verified` where the method gives it).
2. `createdAt` is not required to equal `request.time`; client could back-date. Require `request.time` and type timestamp.
3. `create` does not require `email` and `name` types to be present or `email` a string; hasOnly allows omitted keys. Phone users have no email: email must be optional but, if present, match the token.
4. No `phone` field exists; add (matching `token.phone_number`) before phone sign-in goes live. DATA-MODEL.md also needs it.
5. Google users may have no display name: the client must supply a fallback, since `name` is required by create.
6. Self-delete is denied, so account deletion needs a Cloud Function (section 6).
7. Doc id equals uid is enforced; a user with `role=brand` or `admin` claims can still create a doc, and `role` is forced to `shopper` there, which can mislead the "informational mirror". Either let a Function write the doc or relax rule to accept the claim role.
8. Emulator tests 13 to 18 exist; add tests for items 1 to 3.

## 6. Security
- App Check (reCAPTCHA Enterprise on web) enforced on callable Functions and, once stable, Firestore; Auth enumeration protection left on.
- Rate limits: Firebase Auth limits SMS per number and IP, but add our own cap per uid on `acceptBrandInvite` and checkout creation; Cloud Armor/limits as cost allows (to be confirmed).
- SMS abuse (SMS pumping, toll fraud): hold phone until Raj accepts cost; when enabled, use App Check plus reCAPTCHA, an SMS region allow-list (India only to start), a daily spend alert and a budget cap, and per-number and per-IP throttles.
- Session length: Firebase ID tokens last 1 hour and refresh silently; keep default persistence; require fresh sign-in before account deletion; admin sessions are as short as practical (decision for Derek).
- Sign out everywhere: a Function calling `revokeRefreshTokens(uid)` on request (and for brand/admin on claim change); rules or Functions that act for money check `auth_time`/revocation.
- Claims: never trust client-sent role; refresh the token after a change.
- Account deletion and data export (DPDP Act readiness, stated cautiously; a lawyer must confirm what applies, notices, consent wording, retention and the grievance contact): provide a "delete my account" and "download my data" request. Deletion Function removes the Auth user and `users/{uid}`, anonymises what must be kept (orders for tax and dispute duration, to be confirmed). Export returns a JSON of the user's own `users`, `carts`, `orders` fields. A published privacy notice and consent text are needed before real accounts.
- No secrets in the repo; Firebase web config is public by design but is added only at the gate.

## 7. Risks of the shared Auth project, and avoiding collisions
- Auth users, providers, authorised domains, email templates, password policy and SMS settings are PROJECT-wide; Firestore isolation (shop2) does not isolate Auth.
- A user of the old platform signing in to the new site is a real person; we must not break their login.
- Rules: NEVER call listUsers, bulk import/delete, or create users in shop69-1. No scripts that write Auth. Test with the Auth emulator only.
- Do not change project-wide Auth settings (providers, authorised domains, templates, blocking functions, password policy, tenant) without Raj and a written check against the old platform. Adding our domain to authorised domains is such a change and needs Raj.
- Existing custom claims: the old platform may use claims named `role` or `admin`. Before launch, Raj or Derek must check a few known accounts in the console (not by script) to confirm claim names and semantics. If they collide, switch our claims to namespaced ones (for example `s2role`, `s2brandId`) and update rules, DATA-MODEL, and the contract mapping.
- Blocking functions or Auth triggers deployed in the project would fire for old-platform users too; we deploy none. Functions deployment must list only our functions (`--only functions:<name>`).
- Shared `uid` space: an old user's uid has no `users/{uid}` in shop2 until first sign-in; code must treat "no doc" as "create".
- Google OAuth consent screen and sign-in providers are shared; branding must stay accurate for both sites (check with Raj).

## 8. Costs
All to be confirmed: Google sign-in (to be confirmed), SMS per code (to be confirmed, depends on plan and country), email link (to be confirmed), App Check/reCAPTCHA Enterprise (to be confirmed), Cloud Functions on Blaze (to be confirmed). No figures are asserted here.

## 9. Rollout plan with gates
0. Now: plan and disabled scaffold; `AUTH_LIVE=false`, header shows signed out. Gate: Derek reviews plan.
1. Emulator build: Auth emulator + Firestore emulator on shop2 rules; implement Google, `users` creation, rules fixes (section 5). Gate: Tess passes the plan below on emulators.
2. shop2 exists (Raj/Dax creates it) and rules deployed to shop2 only. Gate: Raj confirms D12, claim-name check (section 7), privacy notice text.
3. Preview with real Google sign-in for a small test list. Gate: Raj approves; test accounts deleted afterwards.
4. Brand invite Function and admin script; first brand invite by Raj. Gate: invite policy decided.
5. Phone codes: only after Raj accepts SMS cost and abuse controls are on.
6. Email link: later.
7. Live: only Raj, only after sections 5 and 7 are closed and a lawyer has reviewed privacy and deletion.

## 10. Needed from Raj
- SMS cost decision (accept/not, monthly cap).
- Brand invite policy: who may be invited, how many, approval steps, invite expiry.
- Support and grievance email address (placeholder `SUPPORT_EMAIL_TBC`; do not invent).
- Confirmation of D12 (shop2), and a manual console check of old-platform claim names.
- Consent to adding our domain to Auth authorised domains and Google consent screen wording.

## 11. Test plan for Tess (emulators only, no cloud)
1. `AUTH_LIVE=false`: page loads, `SHOP_AUTH={state:'out'}`, `SHOP_AUTH_LIVE=false`, event fired, no network call to Firebase.
2. Guard: any database id other than `shop2` throws.
3. Contract mapping: no claim -> shopper; `role=brand` without brandId -> shopper; brand with brandId -> brand; admin -> admin; no displayName -> email prefix; names rendered as text (try `<img onerror>` as a name).
4. Rules tests 13 to 18 plus new tests: email mismatch, backdated createdAt, extra keys, role escalation, reading another user, self-delete denied.
5. Flow: guest -> checkout prompts sign-in -> returns to checkout; cart merge.
6. Brand invite: wrong email, unverified email, expired, reused invite all fail; right one sets claims after token refresh.
7. Admin script on the emulator only: needs confirmation, changes one user, refuses without `--project` for real use.
8. Sign-out everywhere revokes tokens; deletion and export produce expected results.
9. Accessibility: sign-in dialog keyboard and screen reader, focus return, reduced motion.
10. Confirm no script lists Auth users (grep for listUsers) and nothing is pointed at shop69-1.
