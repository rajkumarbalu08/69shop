# Firestore Rules Tests (Tess, S1-07)

Covers the 38 cases in DATA-MODEL.md section 6 against `firestore.rules` (root of repo, draft, not wired in `firebase.json`). Run before 19 Dec (D6.9). Storage rules get the same treatment once written.

## 1. Disk warning
/home has only ~140 MB free. Never run `npm install` in the repo and keep no `node_modules` there. Work in /tmp (as with other projects):
```
mkdir -p /tmp/rules-test && cd /tmp/rules-test
npm init -y
npm i --no-audit --no-fund @firebase/rules-unit-testing firebase firebase-tools mocha
```
(about 300 MB of packages may exceed /tmp too; check `df -h /tmp` first. If short, use `npx firebase-tools` and `npm i --no-save` only the first and mocha, and delete with `rm -rf /tmp/rules-test` afterwards. `firebase-tools` may already be installed globally; reuse it.) Emulator JAR downloads to `~/.cache/firebase/emulators`; set `XDG_CACHE_HOME=/tmp/cache` to keep it off /home. Java 11+ is required.

## 2. How to run
```
cd /tmp/rules-test
cp ~/69shop/firestore.rules .
cat > firebase.json <<'J'
{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8080},"ui":{"enabled":false}}}
J
XDG_CACHE_HOME=/tmp/cache npx firebase emulators:exec --only firestore --project demo-69shop "npx mocha rules.test.mjs --timeout 20000"
```
Use a `demo-` project id so nothing touches `shop69-1`. Copy the rules file; never edit the repo copy from here. Do not deploy.

## 3. Script outline: /tmp/rules-test/rules.test.mjs
```js
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';

let env;
const ctx = {
  anon:    () => env.unauthenticatedContext().firestore(),
  shopperA:() => env.authenticatedContext('A', { role: 'shopper' }).firestore(),
  shopperB:() => env.authenticatedContext('B', { role: 'shopper' }).firestore(),
  brandX:  () => env.authenticatedContext('bx', { role: 'brand', brandId: 'x' }).firestore(),
  brandY:  () => env.authenticatedContext('by', { role: 'brand', brandId: 'y' }).firestore(),
  admin:   () => env.authenticatedContext('adm', { role: 'admin' }).firestore(),
};

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-69shop',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: 'localhost', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {       // fixtures (DATA-MODEL s6)
    const db = c.firestore();
    await setDoc(doc(db,'brands/x'), { slug:'x', name:'X', status:'active', ownerUid:'bx' });
    await setDoc(doc(db,'brands/y'), { slug:'y', name:'Y', status:'active', ownerUid:'by' });
    await setDoc(doc(db,'brands/z'), { slug:'z', name:'Z', status:'pending', ownerUid:'bz' });
    await setDoc(doc(db,'products/px1'), { brandId:'x', status:'active', price:99900, mrp:129900, variants:[{sku:'a',size:'M',stock:5}] });
    await setDoc(doc(db,'products/px2'), { brandId:'x', status:'draft',  price:50000, mrp:50000, variants:[] });
    await setDoc(doc(db,'products/py1'), { brandId:'y', status:'active', price:70000, mrp:70000, variants:[] });
    await setDoc(doc(db,'orders/o1'), { uid:'A', brandId:'x', status:'paid', total:99900, items:[], checkoutId:'c1' });
    await setDoc(doc(db,'users/B'), { email:'b@x.in', role:'shopper' });
    await setDoc(doc(db,'carts/B'), { items:[] });
    await setDoc(doc(db,'checkouts/c1'), { uid:'A', total:99900, status:'paid' });
    await setDoc(doc(db,'featured/home'), { productIds:[], brandIds:[] });
  });
});

describe('rules', () => {
  it('1 anon reads active brand',      () => assertSucceeds(getDoc(doc(ctx.anon(),'brands/x'))));
  it('2 anon reads pending brand',     () => assertFails(getDoc(doc(ctx.anon(),'brands/z'))));
  it('4 anon reads draft product',     () => assertFails(getDoc(doc(ctx.anon(),'products/px2'))));
  it('9 brandX moves product to y',    () => assertFails(updateDoc(doc(ctx.brandX(),'products/px1'), { brandId:'y' })));
  it('10 float price',                 () => assertFails(setDoc(doc(ctx.brandX(),'products/n1'), { brandId:'x', status:'draft', price:99.5, mrp:100 })));
  it('14 shopper creates admin user',  () => assertFails(setDoc(doc(ctx.shopperA(),'users/A'), { email:'a@x.in', role:'admin' })));
  it('28 brandX ships o1 with tracking', () => assertSucceeds(updateDoc(doc(ctx.brandX(),'orders/o1'), { status:'shipped', tracking:{carrier:'dtdc',number:'1'} })));
  it('29 brandX sets delivered',       () => assertFails(updateDoc(doc(ctx.brandX(),'orders/o1'), { status:'delivered' })));
  it('31 admin client-writes order',   () => assertFails(setDoc(doc(ctx.admin(),'orders/o2'), { uid:'A', brandId:'x' })));
  it('37 unlisted collection',         () => assertFails(getDoc(doc(ctx.admin(),'secrets/s1'))));
  // ...remaining cases 3,5-8,11-13,15-27,30,32-36,38 follow the same pattern: one `it` per table row,
  // name = row number + description, assertSucceeds for ALLOW, assertFails for DENY.
});
```
Add extra negatives beyond the table: cart with 51 items (21), string over length limits, tampered `createdAt`, suspended brand user write (DATA-MODEL s7 gap), `gstin` readable by anon (known gap: expect to flip to DENY once moved to `brands/{id}/private/info`), token without `role` claim, user doc says admin but claim says shopper (must DENY: rules read the claim).

## 4. Reporting
- Output table: case number, description, expected, actual, PASS/FAIL. Save in docs/reports.
- Any case failing a DENY expectation (data exposed or write allowed) is **S1** (`area-rules`); an ALLOW case failing is S2. Notify Bruno, who escalates S1 to Derek.
- Re-run the whole suite after every change to `firestore.rules`; it is a Pass 2 gate item (G4). Coverage check: `firebase emulators:exec` plus `--debug` and the emulator's `/emulator/v1/projects/demo-69shop:ruleCoverage.html` report if needed.
- Clean up: `rm -rf /tmp/rules-test /tmp/cache` when done.

## 5. Added cases: hardening (Priya, PAYMENTS.md gaps 1, 2, 3, 6)
NOT YET RUN: no Firestore emulator or firebase-tools was available offline when these were written (rules were only read through by hand). Run them with section 2, then record results in docs/reports. Extra fixtures needed: `products/pe1` = `{brandId:'x', category:'electronics', status:'draft', price:99900, mrp:99900, variants:[{sku:'e',stock:3}]}`, `products/pe2` = same but `status:'active', compliance:{verified:true}, gstRate:18` (admin-verified), and `valid` below = `{brandId:'x', name:'N', status:'draft', price:1000, mrp:1000, images:[], variants:[{sku:'a',stock:1}]}`.

| # | Actor | Action | Expect |
|---|---|---|---|
| H1 | brandX | create product = valid + `compliance:{verified:true}` | DENY |
| H2 | brandX | create product = valid + `gstRate:18` | DENY |
| H3 | brandX | update px1 set `compliance:{verified:true}` | DENY |
| H4 | brandX | update px1 set `gstRate:5` | DENY |
| H5 | brandX | update pe2 set `compliance.verified:false` or change `gstRate` | DENY |
| H6 | brandX | update pe1 set `status:'active'` | DENY |
| H7 | brandX | create valid + `category:'electronics'`, `status:'active'` | DENY |
| H8 | brandX | create valid + `category:'electronics'`, `status:'draft'` | ALLOW |
| H9 | brandX | update px1 (non-electronics) set `category:'electronics'` keeping `active` | DENY |
| H10 | brandX | update pe2 (already active electronics) change `price` only | ALLOW |
| H11 | admin | update pe1 set `status:'active'` with `compliance` | ALLOW |
| H12 | admin | update px1 set `compliance` and `gstRate` | ALLOW |
| H13 | brandX | update px1 `price` only (compliance/gstRate untouched) | ALLOW |
| H14 | brandX | create valid with `variants:[{sku:'a',stock:-1}]` | DENY |
| H15 | brandX | variant `stock:1.5` | DENY |
| H16 | brandX | variant with `stock` missing | DENY |
| H17 | brandX | variant `sku:123` (number) or missing | DENY |
| H18 | brandX | 30 variants all valid / 30th invalid | ALLOW / DENY |
| H19 | brandX | valid variant with `stock:0` | ALLOW |
| H20 | brandX | create valid + `condition:'refurbished'` | DENY |
| H21 | brandX | create valid + `condition:'open-box'` | DENY |
| H22 | brandX | create valid + `condition:'new'`, and with no `condition` | ALLOW |
| H23 | brandX | update brands/x `city` only (no `story` in write; story already on doc) | ALLOW |
| H24 | brandX | update brands/x `story` as number, or over 5000 chars | DENY |

Note: an existing product that already has bad variants cannot be edited by its brand until fixed (update runs `validProduct` on the whole doc); admin is unaffected.
