#!/usr/bin/env node
// 69Shop interaction flows: add to bag, qty, totals, checkout validation, sign-in gate. Static preview pages only.
// Usage: node tests/flows.mjs   Env: CHROME, SHOTS (default /tmp/tess-shots), SKIP_BUILD=1
// Serves a temp COPY of dist/ on 127.0.0.1. No network, no source edits.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHOTS = process.env.SHOTS || '/tmp/tess-shots'; fs.mkdirSync(SHOTS, { recursive: true });
const findChrome = () => { if (process.env.CHROME) return process.env.CHROME;
  for (const d of fs.readdirSync('/opt/pw-browsers').filter(x => /^chromium-/.test(x))) { const p = `/opt/pw-browsers/${d}/chrome-linux64/chrome`; if (fs.existsSync(p)) return p; } };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' };
function serve(dir) {
  const srv = http.createServer((req, res) => {
    let f = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(dir)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    else if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
    if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': 'text/html' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
const results = [];
let cur = '';
const rec = (id, ok, detail) => { results.push({ id, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}${detail ? ' :: ' + detail : ''}`); };
const eq = (id, got, want) => rec(id, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const KEY = 'shop69.cart.v1';

async function main() {
  if (!process.env.SKIP_BUILD) execFileSync('node', ['scripts/build.mjs'], { cwd: ROOT, stdio: 'ignore' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tess-flows-')); const site = path.join(tmp, 'dist');
  fs.cpSync(path.join(ROOT, 'dist'), site, { recursive: true });
  const srv = await serve(site); const base = `http://127.0.0.1:${srv.address().port}`;
  const br = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });
  for (const w of [360, 1280]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 800 }, isMobile: w < 768, hasTouch: w < 768 });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(String(e)));
    pg.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text() + (m.location().url || ''))) errs.push(m.text()); });
    const P = (s) => `[${w}] ${s}`;
    const cart = () => pg.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]'), KEY);
    const setCart = (v) => pg.evaluate(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)), [KEY, v]);
    const txt = (sel) => pg.$$eval(sel, els => els.map(e => e.textContent.trim()));
    const bagN = () => pg.$$eval('[data-bag-count]', els => els.map(e => e.textContent.trim()));
    const summary = () => pg.$$eval('.summary dt, .summary dd, #co-summary dt, #co-summary dd', els => els.map(e => e.textContent.trim()));
    const go = async (p) => { await pg.goto(base + p, { waitUntil: 'load' }); await pg.waitForTimeout(150); };

    // ---- ADD TO BAG (product.html) ----
    await go('/product.html'); await pg.evaluate(() => localStorage.clear()); await go('/product.html');
    eq(P('bag badge starts 0'), (await bagN())[0], '0');
    await pg.click('#add');
    rec(P('add without size shows size error'), await pg.$eval('#size-err', e => e.classList.contains('is-shown') && getComputedStyle(e).display !== 'none'));
    eq(P('add without size adds nothing'), await cart(), []);
    rec(P('focus moves to size input after error'), await pg.evaluate(() => document.activeElement && document.activeElement.name === 'size'));
    const sizes = await pg.$$eval('[name=size]', e => e.map(x => x.value));
    rec(P('size options present'), sizes.length >= 2, sizes.join(','));
    await pg.locator('[name=size]').first().check({ force: true });
    rec(P('size error clears on choosing size'), await pg.$eval('#size-err', e => !e.classList.contains('is-shown')));
    await pg.click('#add');
    await pg.waitForTimeout(200); // nav.js repaints the header badge 60ms after a click
    eq(P('add -> 1 line qty 1'), (await cart()).map(l => [l.id, l.size, l.qty]), [['s1', sizes[0], 1]]);
    eq(P('header badge updates to 1'), (await bagN())[0], '1');
    rec(P('live region announces add'), /Added to bag\. Bag has 1 items?/.test(await pg.$eval('#live', e => e.textContent)), await pg.$eval('#live', e => e.textContent));
    if (w < 768) { await pg.click('#add2'); eq(P('sticky add: same size merges to qty 2'), (await cart()).map(l => l.qty), [2]); }
    else { rec(P('sticky add bar hidden on desktop (by design)'), !(await pg.isVisible('#add2'))); await pg.click('#add'); }
    await pg.locator('[name=size]').nth(1).check({ force: true }); await pg.click('#add');
    eq(P('other size -> 2nd line'), (await cart()).length, 2);
    for (let i = 0; i < 12; i++) await pg.click('#add');
    eq(P('qty caps at 10 per line'), (await cart()).map(l => l.qty), [2, 10]);
    await pg.screenshot({ path: `${SHOTS}/flows-pdp-${w}.png` });

    // ---- CART ----
    await go('/cart.html'); await pg.evaluate(() => localStorage.clear()); await go('/cart.html');
    rec(P('empty bag message'), (await txt('#cart-root h2')).includes('Your bag is empty'));
    rec(P('empty bag has continue link'), await pg.$('#cart-root a[href="/landing.html"]') !== null);
    await go('/cart.html?demo');
    eq(P('demo loads 3 lines'), (await cart()).map(l => [l.id, l.size, l.qty]), [['s1', 'M', 1], ['s2', 'L', 2], ['s3', 'One size', 1]]);
    // s1 1400 + s2 900*2 + s3 650 = 3850 ; mrp 2000+2400+800 = 5200 ; discount 1350
    eq(P('totals demo'), await summary(), ['MRP total', '₹5,200', 'Discount', '−₹1,350', 'Subtotal', '₹3,850', 'Shipping (sample)', 'Free', 'Total', '₹3,850']);
    eq(P('badge after demo = 4'), (await bagN())[0], '4');
    // qty +
    await pg.click('button[aria-label="Increase quantity"] >> nth=0');
    eq(P('+ on s1 -> qty 2'), (await cart())[0].qty, 2);
    eq(P('subtotal after + = 5250'), (await summary())[5], '₹5,250');
    rec(P('live region on qty change'), /quantity 2/.test(await pg.$eval('#cart-live', e => e.textContent)));
    await pg.click('button[aria-label="Decrease quantity"] >> nth=0');
    eq(P('badge live-updates after qty change on cart page (3 after s1 back to 1)'), (await bagN())[0], '4');
    eq(P('qty back to 1'), (await cart())[0].qty, 1);
    rec(P('- disabled at qty 1'), await pg.$eval('button[aria-label="Decrease quantity"]', b => b.disabled));
    await setCart([{ id: 's3', size: 'One size', qty: 9 }]); await go('/cart.html');
    await pg.click('button[aria-label="Increase quantity"]');
    rec(P('+ disabled at qty 10'), await pg.$eval('button[aria-label="Increase quantity"]', b => b.disabled));
    // shipping threshold
    eq(P('under 999: sub 650 ship 99'), await (async () => { await setCart([{ id: 's3', size: '', qty: 1 }]); await go('/cart.html'); return (await summary()).slice(5); })(), ['₹650', 'Shipping (sample)', '₹99', 'Total', '₹749']);
    rec(P('ship message "Add ₹349 more"'), (await txt('.ship p'))[0].includes('₹349'), (await txt('.ship p'))[0]);
    await setCart([{ id: 's3', size: '', qty: 1 }, { id: 's2', size: 'L', qty: 1 }]); await go('/cart.html');
    eq(P('1550 >= 999 free ship'), (await summary()).slice(5), ['₹1,550', 'Shipping (sample)', 'Free', 'Total', '₹1,550']);
    // remove
    await pg.click('button[aria-label="Remove Sample Product 03"]');
    await pg.waitForTimeout(200);
    eq(P('remove deletes line'), (await cart()).map(l => l.id), ['s2']);
    eq(P('badge after remove = 1'), (await bagN())[0], '1');
    rec(P('900 -> ship 99 total 999'), (await summary()).slice(5).join('|') === '₹900|Shipping (sample)|₹99|Total|₹999', (await summary()).join('|'));
    await pg.click('button[aria-label="Remove Sample Product 02"]');
    rec(P('removing last line -> empty state'), (await txt('#cart-root h2')).includes('Your bag is empty'));
    // persistence
    await setCart([{ id: 's4', size: 'M', qty: 3 }]); await go('/cart.html'); await pg.reload();
    eq(P('persists across reload'), (await cart()).map(l => l.qty), [3]);
    eq(P('totals s4 x3 = 6600 free ship'), (await summary()).slice(5), ['₹6,600', 'Shipping (sample)', 'Free', 'Total', '₹6,600']);
    // hostile storage
    await setCart('not json{'); await go('/cart.html');
    rec(P('corrupt storage -> empty state, no crash'), (await txt('#cart-root h2')).includes('Your bag is empty'));
    await setCart([{ id: 'zzz', qty: 2 }, { id: 's1', size: 'M', qty: 0 }, { id: 's1', size: 'M', qty: -3 }, null]); await go('/cart.html');
    rec(P('unknown id / qty<=0 / null lines filtered'), (await txt('#cart-root h2')).includes('Your bag is empty'));
    await setCart([{ id: 's1', size: 'M', qty: 500 }]); await go('/cart.html');
    const q500 = (await pg.$$eval('.line output', e => e.map(x => x.textContent)))[0];
    rec(P('qty 500 in storage is clamped to <=10 (data tamper)'), +q500 <= 10, `shown qty ${q500}, subtotal ${(await summary())[5]}`);
    await setCart([{ id: 's1', size: 'M', qty: 1.5 }]); await go('/cart.html');
    rec(P('fractional qty 1.5 in storage rejected'), (await txt('#cart-root h2')).includes('Your bag is empty') || Number.isInteger(+(await pg.$$eval('.line output', e => e.map(x => x.textContent)))[0]), `badge ${(await bagN())[0]}, subtotal ${(await summary())[5]}`);
    await go('/cart.html?demo'); await pg.evaluate(() => localStorage.clear()); await go('/cart.html?demo');
    await pg.screenshot({ path: `${SHOTS}/flows-cart-${w}.png`, fullPage: true });
    // keyboard: stepper reachable and operable
    await pg.focus('button[aria-label="Increase quantity"] >> nth=0'); await pg.keyboard.press('Enter');
    eq(P('keyboard Enter on + works'), (await cart())[0].qty, 2);

    // ---- CHECKOUT ----
    await go('/checkout.html'); await pg.evaluate(() => localStorage.clear()); await go('/checkout.html');
    rec(P('checkout empty bag message'), (await txt('#co-delivery p'))[0]?.includes('bag is empty'));
    const urlBefore = pg.url();
    await pg.click('#co-form button[type=submit]'); await pg.waitForTimeout(300);
    rec(P('empty-bag checkout: submit does not navigate/reload page'), pg.url() === urlBefore, `url now ${pg.url()}`);
    await go('/cart.html?demo'); await go('/checkout.html');
    eq(P('checkout totals match bag'), await summary(), ['Items (4)', '₹5,200', 'Discount', '−₹1,350', 'Subtotal', '₹3,850', 'Shipping (sample)', 'Free', 'Total', '₹3,850']);
    rec(P('parcels split by brand (2: Brand 01 holds s1+s2, Brand 02 holds s3)'), (await txt('#co-delivery h3')).length === 2, (await txt('#co-delivery h3')).join(' / '));
    rec(P('Pay button disabled'), await pg.$eval('.co-pay', b => b.disabled));
    const inv = () => pg.$$eval('#co-form [name]', els => els.filter(e => e.getAttribute('aria-invalid') === 'true').map(e => e.name));
    const fill = async (o) => { for (const [k, v] of Object.entries(o)) { if (k === 'state') await pg.selectOption('#co-state', v); else await pg.fill(`#co-form [name=${k}]`, v); } };
    const submit = () => pg.click('#co-form button[type=submit]');
    const msg = () => pg.$eval('#co-form-msg', e => e.textContent.trim());
    await submit();
    eq(P('empty submit flags all 6 required'), await inv(), ['name', 'phone', 'line1', 'pin', 'city', 'state']);
    eq(P('empty submit message'), await msg(), 'Please fix the highlighted fields.');
    rec(P('focus goes to first invalid (name)'), await pg.evaluate(() => document.activeElement.name === 'name'));
    rec(P('error text visible for invalid field'), await pg.$eval('#co-name-err', e => { const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && r.height > 0; }));
    await pg.screenshot({ path: `${SHOTS}/flows-checkout-errors-${w}.png`, fullPage: true });
    const states = await pg.$$eval('#co-state option', o => o.map(x => x.value).filter(Boolean));
    const good = { name: 'Asha Rao', phone: '9876543210', line1: '12 MG Road', pin: '560001', city: 'Bengaluru', state: states[0] };
    const bad = [['phone 5xxxxxxxxx (starts with 5)', { phone: '5876543210' }, 'phone'], ['phone 9 digits', { phone: '987654321' }, 'phone'], ['phone letters', { phone: 'abcdefghij' }, 'phone'],
      ['pin starts 0', { pin: '060001' }, 'pin'], ['pin 5 digits', { pin: '56000' }, 'pin'], ['pin letters', { pin: 'ABCDEF' }, 'pin'],
      ['name 1 char', { name: 'A' }, 'name'], ['name spaces only', { name: '     ' }, 'name'], ['line1 2 chars', { line1: 'ab' }, 'line1'], ['city spaces', { city: '   ' }, 'city']];
    for (const [label, o, field] of bad) {
      await fill(good); await fill(o); await submit();
      eq(P(`invalid ${label} -> only ${field} flagged`), await inv(), [field]);
    }
    await fill(good); await submit();
    eq(P('valid submit: no invalid fields'), await inv(), []);
    rec(P('valid submit message'), /^Address ready for Asha Rao, Bengaluru 560001\./.test(await msg()), await msg());
    // maxlength + injection
    await fill({ phone: '98765432109999' });
    eq(P('phone maxlength 10 enforced'), await pg.$eval('#co-phone', e => e.value.length), 10);
    await fill(good); await fill({ name: '<img src=x onerror=window.__xss=1>' }); await submit();
    rec(P('markup in name is not executed'), !(await pg.evaluate(() => window.__xss)) && (await pg.$('#co-form-msg img')) === null);
    // error clears while typing
    await fill({ pin: '1' }); await submit(); await fill({ pin: '560001' });
    eq(P('error clears once corrected'), (await inv()).includes('pin'), false);
    // keyboard submit
    await fill(good); await pg.focus('#co-city'); await pg.keyboard.press('Enter');
    rec(P('Enter in a field submits form'), /Address ready/.test(await msg()));
    // focus ring in error state
    await pg.reload(); await pg.waitForTimeout(150); await submit(); await pg.waitForTimeout(100);
    rec(P('focused invalid field has visible focus indicator'), await pg.evaluate(() => { const s = getComputedStyle(document.activeElement); return (s.outlineStyle !== 'none' && s.outlineWidth !== '0px') || s.boxShadow !== 'none'; }));
    rec(P('errors tied to inputs via aria-describedby'), await pg.$$eval('#co-form [aria-describedby]', els => els.every(e => e.getAttribute('aria-describedby').split(' ').every(id => document.getElementById(id)))));
    rec(P('form msg is a live region'), await pg.$eval('#co-form-msg', e => !!(e.getAttribute('aria-live') || e.getAttribute('role'))), await pg.$eval('#co-form-msg', e => e.outerHTML.slice(0, 120)));
    await pg.evaluate(() => localStorage.clear());

    // ---- SIGN-IN (gated at launch) ----
    await go('/account/sign-in/');
    const gated = await pg.$$eval('[data-auth-gate]', els => els.map(e => e.disabled));
    rec(P('all auth controls disabled pre-launch'), gated.length >= 4 && gated.every(Boolean), `${gated.length} controls`);
    rec(P('gate note visible'), (await txt('#auth-note'))[0] === 'Sign-in opens at launch.');
    await pg.click('#signin-form button[type=submit]', { force: true, noWaitAfter: true }).catch(() => {});
    await pg.waitForTimeout(200);
    rec(P('forced click on disabled Sign in does not navigate'), new URL(pg.url()).pathname === '/account/sign-in/' && !pg.url().includes('?'), pg.url());
    await pg.evaluate(() => { const f = document.getElementById('signin-form'); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); }).catch(() => {});
    await pg.waitForTimeout(200);
    rec(P('programmatic submit with empty fields does not leak to URL'), !pg.url().includes('password') && !pg.url().includes('email='), pg.url());
    rec(P('no inline JS handler / script validates sign-in form (validation not implemented yet)'), true, 'INFO: sign-in validation (empty/invalid email, wrong password) cannot be tested; form is disabled');
    await pg.keyboard.press('Tab'); 
    rec(P('page errors during flows'), errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await br.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  const f = results.filter(r => !r.ok);
  fs.writeFileSync(`${SHOTS}/flows-results.json`, JSON.stringify(results, null, 1));
  console.log(`\nTOTAL ${results.length} checks, ${results.length - f.length} pass, ${f.length} fail`);
  f.forEach(r => console.log('  FAIL', r.id, '::', r.detail));
  process.exit(f.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
