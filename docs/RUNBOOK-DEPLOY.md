# Deploy Runbook (Dax)

Project `shop69-1`. GitHub Actions is **billing-locked**, so all deploys are manual with the Firebase CLI until fixed.
Do not edit `firebase.json`, `.firebaserc` or `.github` without Derek's approval.

## Build
`dist/` is gitignored and is generated from `src/` by `npm run build` (`scripts/build.mjs`). Always rebuild before a deploy; never edit `dist/`.

## Preview deploy
```
npm run build
firebase hosting:channel:deploy dev-YYYYMMDD --expires 7d
```
- Naming: `dev-YYYYMMDD` (add `-b`, `-c` for more per day); `dev-test` for pipeline tests (`--expires 1d`); `rc-vX.Y` for release candidates.
- The command prints `Channel URL (shop69-1): https://shop69-1--<channel>-<hash>.web.app [expires ...]`.
- Share that URL in the GitHub Issue (or report) for Tess and the owner. Log it in `docs/RELEASES.md`.
- Re-deploying the same channel name keeps the URL and refreshes the content/expiry.

## List and expire channels
```
firebase hosting:channel:list
firebase hosting:channel:delete <name>      # preview channels only, never "live"
firebase hosting:channel:deploy <name> --expires 1d   # shorten expiry
```
Policy: previews expire after 7 days (1 day for tests). Delete stale channels weekly.

## Release to live
Only when BOTH are true: (a) Tess PASS on the preview URL, (b) owner's explicit OK.
Pre-release checklist:
- [ ] Tess PASS recorded for this exact build (channel + version id)
- [ ] Owner OK recorded (date, wording)
- [ ] No open Sev1/Sev2 bugs (Bruno)
- [ ] `npm run build` clean from the release commit
- [ ] Current live release noted (rollback target) in docs/RELEASES.md
- [ ] Rules/indexes changes deployed separately and verified, if any
- [ ] Lighthouse/CWV and reduced-motion checked on the preview

Procedure (promote the tested preview, no rebuild drift):
```
firebase hosting:clone shop69-1:<channel> shop69-1:live
```
Then verify https://shop69-1.web.app (HTTP 200, expected title), check the custom domain, and add a row to docs/RELEASES.md.
`firebase deploy` to live is not used.

## Switch live between Coming Soon and the new site
- Coming Soon lives on branch `main`; the new site on `dev`/release branch.
- To show the new site: release as above (clone the approved channel to live).
- To go back to Coming Soon: roll back (below) to the Coming Soon release, or check out `main`, `npm run build`, deploy to a preview channel, verify, then `hosting:clone` that channel to live.

## Rollback
1. Firebase Console > Hosting > Release history > pick the previous release > Rollback. (fastest)
2. CLI: `firebase hosting:clone shop69-1:<previous-channel> shop69-1:live`, or `firebase hosting:clone shop69-1@<VERSION_ID> shop69-1:live` (version ids from release history).
3. Verify live URL, announce to owner, log in docs/RELEASES.md and open a Bruno issue.
Release history is never deleted.
