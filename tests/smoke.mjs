#!/usr/bin/env node
// 69Shop real-browser smoke (Node port of smoke.py). Zero dependencies beyond a global `playwright`.
// Usage: node tests/smoke.mjs [--widths=360,1280] [pages relative to dist/ ...]
// Env: CHROME (default: first chrome under /opt/pw-browsers/chromium*/), SHOTS (default /tmp/tess-shots), SKIP_BUILD=1
// Serves a temp COPY of dist/ locally (clean URLs like /cart resolve to .html). Never edits src/ or dist/.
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
const args = process.argv.slice(2);
const widths = (args.find(a => a.startsWith('--widths=')) || '--widths=360,1280').slice(9).split(',').map(Number);
const DEFAULT_PAGES = ['index.html', 'landing.html', 'product.html', 'cart.html', 'checkout.html', 'order-confirmation.html',
  'c/clothing/index.html', 'p/sample-brand-01-sample-tee-01/index.html', 'account/sign-in/index.html', 'search/index.html', '404.html'];
const pagesArg = args.filter(a => !a.startsWith('--'));

const findChrome = () => {
  if (process.env.CHROME) return process.env.CHROME;
  for (const d of fs.readdirSync('/opt/pw-browsers').filter(x => /^chromium-/.test(x))) {
    const p = `/opt/pw-browsers/${d}/chrome-linux64/chrome`; if (fs.existsSync(p)) return p;
  }
  return undefined;
};

const JS_CHECKS = `() => {
  const out = {};
  const de = document.documentElement;
  out.overflow = {scrollWidth: de.scrollWidth, innerWidth: innerWidth};
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const sel = e => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id;
    if (e.className && typeof e.className === 'string') s += '.' + e.className.trim().split(/\s+/).slice(0,2).join('.');
    return s; };
  // overflow offenders
  out.offenders = [...document.querySelectorAll('body *')].filter(e => vis(e) && e.getBoundingClientRect().right > innerWidth + 1
      && !e.closest('[style*="overflow"],.table-wrap')).slice(0, 8).map(e => sel(e) + ' right=' + Math.round(e.getBoundingClientRect().right));
  // clipped text
  out.clipped = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e);
    return vis(e) && !/visually-hidden|sr-only/.test(String(e.className)) && (s.overflow === 'hidden' || s.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 1 && e.textContent.trim(); })
    .slice(0, 10).map(e => sel(e) + \` sw=\${e.scrollWidth} cw=\${e.clientWidth}\`);
  // tap targets
  const tt = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],summary')].filter(e => vis(e) || e.closest('label'));
  out.tapSmall = tt.map(e => { const box = (e.matches('input[type=checkbox],input[type=radio]') && e.closest('label')) || e; const r = box.getBoundingClientRect(); if (!r.width) return {w:99,h:99}; return {el: sel(e), w: Math.round(r.width), h: Math.round(r.height), t: (e.textContent||e.value||'').trim().slice(0,24), inline: e.tagName==='A' && !!e.closest('p,li') && e.parentElement.childNodes.length>1}; })
    .filter(x => x.w < 44 || x.h < 44);
  out.tapTotal = tt.length;
  // images
  out.images = [...document.images].map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, alt: i.getAttribute('alt')}));
  out.links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
  // a11y
  const a = {};
  a.lang = de.getAttribute('lang');
  a.title = document.title;
  a.viewportMeta = !!document.querySelector('meta[name=viewport]');
  a.landmarks = {main: document.querySelectorAll('main,[role=main]').length, nav: document.querySelectorAll('nav,[role=navigation]').length,
    header: document.querySelectorAll('header,[role=banner]').length, footer: document.querySelectorAll('footer,[role=contentinfo]').length};
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')];
  a.h1 = hs.filter(h => h.tagName === 'H1').length;
  a.headingSkips = []; let prev = 0;
  hs.forEach(h => { const l = +h.tagName[1]; if (prev && l > prev + 1) a.headingSkips.push(\`h\${prev}->h\${l} "\${h.textContent.trim().slice(0,30)}"\`); prev = l; });
  a.imgNoAlt = [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.getAttribute('src'));
  a.unlabelled = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')].filter(e => {
    if (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) return false;
    if (e.id && document.querySelector(\`label[for="\${CSS.escape(e.id)}"]\`)) return false;
    return !e.closest('label'); }).map(sel);
  a.nameless = [...document.querySelectorAll('a[href],button')].filter(e => !(e.textContent.trim() || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.querySelector('img[alt]:not([alt=""])') || e.getAttribute('title'))).map(sel);
  a.dupIds = (() => { const c = {}; document.querySelectorAll('[id]').forEach(e => c[e.id] = (c[e.id]||0)+1); return Object.keys(c).filter(k => c[k] > 1); })();
  a.skipLink = !!document.querySelector('a[href^="#"]:is(.skip,.skip-link,[class*=skip])');
  out.a11y = a;
  // contrast
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).map(Number); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; };
  const lum = c => { const f = v => { v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); };
  const bgOf = e => { let n = e; const stack = []; while (n) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } n = n.parentElement; }
    let base = {r:255,g:255,b:255}; for (let i = stack.length-1; i>=0; i--) { const c = stack[i]; base = {r:c.r*c.a+base.r*(1-c.a), g:c.g*c.a+base.g*(1-c.a), b:c.b*c.a+base.b*(1-c.a)}; } return base; };
  const seen = new Map();
  [...document.querySelectorAll('h1,h2,h3,p,a,button,label,li,span,small,td,th,.label')].filter(vis).forEach(e => {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const s = getComputedStyle(e); const fg = parse(s.color); if (!fg) return; const bg = bgOf(e);
    const f = fg.a < 1 ? {r:fg.r*fg.a+bg.r*(1-fg.a), g:fg.g*fg.a+bg.g*(1-fg.a), b:fg.b*fg.a+bg.b*(1-fg.a)} : fg;
    const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
    const size = parseFloat(s.fontSize), bold = +s.fontWeight >= 700; const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5; const key = s.color + '|' + bg.r.toFixed(0)+','+bg.g.toFixed(0)+','+bg.b.toFixed(0) + '|' + (large?'L':'N');
    if (!seen.has(key)) seen.set(key, {el: sel(e), text: e.textContent.trim().slice(0,30), fg: s.color, bg: \`rgb(\${bg.r.toFixed(0)},\${bg.g.toFixed(0)},\${bg.b.toFixed(0)})\`, ratio: +ratio.toFixed(2), need, size, n: 0});
    seen.get(key).n++;
  });
  out.contrast = [...seen.values()].filter(x => x.ratio < x.need);
  out.contrastPairs = seen.size;
  out.animations = document.getAnimations().filter(a => a.playState === 'running').length;
  out.bodyTextLen = document.body.innerText.length;
  return out;
}`;
const FOCUS_JS = `() => { const e = document.activeElement; if (!e || e === document.body) return null;
  const s = getComputedStyle(e); const r = e.getBoundingClientRect();
  return {el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className==='string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''),
   text: (e.textContent||e.value||'').trim().slice(0,24), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor,
   boxShadow: s.boxShadow, matchesFocusVisible: e.matches(':focus-visible'), inView: r.bottom > 0 && r.top < innerHeight, w: Math.round(r.width), h: Math.round(r.height)}; }`;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain', '.woff2': 'font/woff2' };
function serve(dir) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); let f = path.join(dir, p);
    if (!f.startsWith(dir)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    else if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
    if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': 'text/html' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function runOne(br, base, site, name, w) {
  const h = w < 768 ? 800 : 800; const tag = `${name.replace(/[\/.]/g, '_')}-${w}`;
  const r = { page: name, vp: w, findings: [] };
  const F = (sev, check, msg) => r.findings.push({ sev, check, msg });
  const ctx = await br.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768 });
  const pg = await ctx.newPage(); const logs = [], failed = [], bad = [];
  pg.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push([m.type(), m.text() + ' @ ' + (m.location().url || '')]); });
  pg.on('pageerror', e => logs.push(['pageerror', String(e)]));
  pg.on('requestfailed', q => { if (!q.url().startsWith(base)) return; failed.push(q.url()); });
  pg.on('response', s => { if (s.status() >= 400) bad.push([s.status(), s.url()]); });
  const resp = await pg.goto(`${base}/${name}`, { waitUntil: 'load' }); await pg.waitForTimeout(500);
  r.status = resp.status();
  await pg.screenshot({ path: `${SHOTS}/${tag}-full.png`, fullPage: true });
  const d = await pg.evaluate(`(${JS_CHECKS})()`);
  r.data = { overflow: d.overflow, tapTotal: d.tapTotal, contrastPairs: d.contrastPairs };
  if (d.overflow.scrollWidth > d.overflow.innerWidth) F(w <= 390 ? 'S2' : 'S3', 'overflow', `scrollWidth ${d.overflow.scrollWidth} > ${w}; offenders: ${JSON.stringify(d.offenders)}`);
  for (const [t, x] of logs) F('S3', 'console', `${t}: ${x.slice(0, 200)}`);
  for (const u of failed) F('S2', 'network', `request failed ${u}`);
  for (const [s, u] of bad) F(name === '404.html' && u.endsWith('404.html') ? 'S4' : 'S2', 'network', `HTTP ${s} ${u}`);
  for (const i of d.images) if (!i.ok) F('S3', 'image', `broken image ${i.src}`);
  for (const href of [...new Set(d.links)]) {
    if (/^(mailto:|tel:|javascript:|https?:\/\/)/.test(href)) continue;
    const [p0, frag] = href.split('#'); const p = p0.split('?')[0];
    if (p) {
      let f = p.startsWith('/') ? path.join(site, p) : path.join(site, path.dirname(name), p);
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f) && !fs.existsSync(f + '.html')) F('S3', 'link', `unresolved link ${href}`);
    } else if (frag && !(await pg.evaluate(f => !!document.getElementById(f), frag))) F('S3', 'link', `anchor #${frag} has no target`);
  }
  for (const c of d.clipped) F('S3', 'clipped', c);
  const blk = d.tapSmall.filter(x => !x.inline);
  if (blk.length) F(w < 768 ? 'S3' : 'S4', 'tap-target', `${blk.length}/${d.tapTotal} under 44px: ` + blk.slice(0, 6).map(x => `${x.el} '${x.t}' ${x.w}x${x.h}`).join('; '));
  for (const c of d.contrast) F('S3', 'contrast', `${c.ratio}:1 (need ${c.need}) '${c.text}' ${c.el} fg ${c.fg} on ${c.bg} x${c.n}`);
  const a = d.a11y;
  if (!a.lang) F('S3', 'a11y', 'html lang missing'); else if (a.lang !== 'en-IN') F('S4', 'a11y', `lang=${a.lang}`);
  if (!a.viewportMeta) F('S2', 'a11y', 'no viewport meta');
  if (a.landmarks.main !== 1) F('S3', 'a11y', `main landmarks: ${a.landmarks.main}`);
  if (a.h1 !== 1) F('S3', 'a11y', `h1 count ${a.h1}`);
  for (const s of a.headingSkips) F('S4', 'a11y', `heading skip ${s}`);
  for (const s of a.imgNoAlt) F('S3', 'a11y', `img without alt ${s}`);
  for (const s of a.unlabelled) F('S3', 'a11y', `form control without label ${s}`);
  for (const s of a.nameless) F('S3', 'a11y', `link/button without accessible name ${s}`);
  for (const s of a.dupIds) F('S4', 'a11y', `duplicate id ${s}`);
  if (!a.skipLink) F('S4', 'a11y', 'no skip link');
  for (let i = 0; i < 10; i++) {
    await pg.keyboard.press('Tab'); const f = await pg.evaluate(`(${FOCUS_JS})()`);
    if (!f) { F('S3', 'focus', `tab stop ${i + 1}: nothing focused`); continue; }
    const ring = (!['none', 'hidden'].includes(f.outlineStyle) && f.outlineWidth !== '0px') || !['none', ''].includes(f.boxShadow);
    if (!ring) F('S2', 'focus', `tab ${i + 1} ${f.el} '${f.text}' no visible focus indicator`);
  }
  const ctx2 = await br.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const p2 = await ctx2.newPage(); await p2.goto(`${base}/${name}`, { waitUntil: 'load' }); await p2.waitForTimeout(400);
  const d2 = await p2.evaluate(`(${JS_CHECKS})()`);
  if (d2.bodyTextLen < d.bodyTextLen * 0.95) F('S2', 'reduced-motion', `content missing (${d2.bodyTextLen} vs ${d.bodyTextLen})`);
  if (d2.animations) F('S3', 'reduced-motion', `${d2.animations} animations still running`);
  if (d2.overflow.scrollWidth > d2.overflow.innerWidth) F('S3', 'reduced-motion', 'overflow under reduced motion');
  await ctx2.close(); await ctx.close();
  return r;
}

async function main() {
  if (!process.env.SKIP_BUILD) execFileSync('node', ['scripts/build.mjs'], { cwd: ROOT, stdio: 'ignore' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tess-dist-')); const site = path.join(tmp, 'dist');
  fs.cpSync(path.join(ROOT, 'dist'), site, { recursive: true });
  const pages = (pagesArg.length ? pagesArg : DEFAULT_PAGES).filter(p => fs.existsSync(path.join(site, p)));
  const srv = await serve(site); const base = `http://127.0.0.1:${srv.address().port}`;
  const br = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });
  const results = [];
  for (const p of pages) for (const w of widths) results.push(await runOne(br, base, site, p, w));
  await br.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  fs.writeFileSync(`${SHOTS}/results.json`, JSON.stringify(results, null, 1));
  const sev = {};
  for (const r of results) {
    console.log(`== ${r.page} @ ${r.vp}: HTTP ${r.status}, ${r.findings.length} findings`);
    for (const f of r.findings) { sev[f.sev] = (sev[f.sev] || 0) + 1; console.log(`  [${f.sev}] ${f.check}: ${f.msg}`); }
  }
  console.log('TOTAL:', JSON.stringify(sev));
}
main().catch(e => { console.error(e); process.exit(2); });
