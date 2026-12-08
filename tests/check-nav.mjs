#!/usr/bin/env node
// Nav/SEO structure checks for a built dist/. Zero dependencies. Usage: node tests/check-nav.mjs [distDir] [--all]
// --all: run rule 7 on every page, not only indexable ones. Rules: docs/seo/NAV-RULES.md
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const ALL = args.includes('--all');
const DIST = path.resolve(args.find(a => !a.startsWith('--')) || './dist');
if (!fs.existsSync(DIST)) { console.error('dist not found: ' + DIST); process.exit(2); }

// Pages exempt from the breadcrumb rule (besides home). Edit deliberately.
// utility pages that are not part of the site tree: 404, the 3D lab, the duplicate landing page, and the sign-in screen
// the 3D lab page is a standalone experiment with no site header by design
const HEADERLESS = new Set(['/lab/showroom.html']);
const BREADCRUMB_EXCEPTIONS = new Set(['/404.html', '/lab/showroom.html', '/landing.html', '/account/sign-in/index.html']);
const MAX_TOP = 8;
const NOINDEX_PREFIXES = ['/account/', '/cart', '/checkout', '/order-confirmation'];

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(DIST);
const pages = files.filter(f => f.endsWith('.html')).map(f => {
  const rel = '/' + path.relative(DIST, f).split(path.sep).join('/');
  const url = rel.endsWith('/index.html') ? rel.slice(0, -10) : rel;
  return { rel, url, html: fs.readFileSync(f, 'utf8') };
});
const isHome = p => p.rel === '/index.html';
const attr = (tag, name) => { const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const stripComments = h => h.replace(/<!--[\s\S]*?-->/g, '');
const blocks = (h, tag) => [...h.matchAll(new RegExp('<' + tag + '\\b[^>]*>[\\s\\S]*?</' + tag + '>', 'gi'))].map(m => m[0]);
const isBreadcrumb = nav => /aria-label\s*=\s*["'][^"']*breadcrumb/i.test(nav.match(/^<nav\b[^>]*>/i)[0]);
const robots = h => (stripComments(h).match(/<meta\b[^>]*name\s*=\s*["']robots["'][^>]*>/i) || [''])[0];
const noindexed = h => /noindex/i.test(attr(robots(h), 'content') || '');
const urlExists = u => {
  const p = decodeURIComponent(u.split('#')[0].split('?')[0]);
  const base = path.join(DIST, p);
  if (!path.resolve(base).startsWith(DIST)) return false;
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return true;
  return fs.existsSync(path.join(base, 'index.html')) || fs.existsSync(base + '.html');
};
const hrefs = h => [...h.matchAll(/<a\b[^>]*>/gi)].map(m => attr(m[0], 'href'));

// Regions: header, footer, and every non-breadcrumb nav
const regions = h => { h = stripComments(h); return [...blocks(h, 'header'), ...blocks(h, 'footer'), ...blocks(h, 'nav').filter(n => !isBreadcrumb(n))]; };
const headerEls = h => blocks(stripComments(h), 'header');

const results = [];
const rule = (id, title, total, fails, note = '') => results.push({ id, title, total, fails, note });

// 1 links resolve
{ const fails = [];
  for (const p of pages) for (const reg of regions(p.html)) for (const href of hrefs(reg)) {
    let bad = null;
    if (href === null || href.trim() === '') bad = 'missing/empty href';
    else if (/^javascript:/i.test(href)) bad = 'javascript: href';
    else if (href.trim() === '#') bad = "'#' only";
    else if (/^(https?:|mailto:|tel:)/i.test(href) || href.startsWith('//')) continue;
    else if (href.startsWith('#')) continue;
    else {
      let t = href; if (!t.startsWith('/')) t = path.posix.join(path.posix.dirname(p.url + (p.url.endsWith('/') ? 'x' : '')), t);
      if (!urlExists(t)) bad = 'target not in dist';
    }
    if (bad) fails.push(`${p.url}: ${href} (${bad})`);
  }
  rule(1, 'Header/nav/footer links point to existing files', pages.length, fails); }

// 2 top-level header links <= 8
{ const fails = []; let withNav = 0;
  for (const p of pages) {
    if (HEADERLESS.has(p.rel)) continue;
    const hd = headerEls(p.html)[0] || '';
    const navs = blocks(hd, 'nav').filter(n => !isBreadcrumb(n) && !/aria-label\s*=\s*["']Menu["']/i.test(n.match(/^<nav\b[^>]*>/i)[0])); // the mobile drawer (aria-label=Menu) repeats the same links; only the visible top bar counts
    if (!navs.length) { fails.push(`${p.url}: no header nav found`); continue; }
    withNav++;
    // count anchors at list depth 1 (not inside a nested ul); logo sits outside nav
    let n = 0;
    for (const nav of navs) { let depth = 0;
      for (const t of nav.matchAll(/<(\/?)(ul|ol)\b[^>]*>|<a\b[^>]*>/gi)) {
        if (t[2]) depth += t[1] ? -1 : 1; else if (depth <= 1) n++; } }
    if (n > MAX_TOP) fails.push(`${p.url}: ${n} top-level links`);
  }
  rule(2, `Top-level header links <= ${MAX_TOP}`, pages.length, fails); }

// 3 no link to unbuilt category
{ const fails = [];
  for (const p of pages) for (const reg of regions(p.html)) for (const href of hrefs(reg)) {
    const m = href && href.match(/^\/c\/([^\/?#]+)/);
    if (m && !fs.existsSync(path.join(DIST, 'c', m[1], 'index.html'))) fails.push(`${p.url}: ${href}`);
  }
  rule(3, 'No nav link to an unbuilt category', pages.length, fails); }

// 4 SearchAction
{ const fails = [];
  for (const p of pages) {
    const found = [];
    for (const m of stripComments(p.html).matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      let j; try { j = JSON.parse(m[1]); } catch { if (/SearchAction/.test(m[1])) found.push('unparseable'); continue; }
      const walkJ = o => { if (Array.isArray(o)) o.forEach(walkJ); else if (o && typeof o === 'object') { if ([].concat(o['@type']).includes('SearchAction')) found.push('ok'); Object.values(o).forEach(walkJ); } };
      walkJ(j);
    }
    if (isHome(p)) { if (found.length !== 1 || found[0] !== 'ok') fails.push(`/ : ${found.length} SearchAction (${found.join(',') || 'none'}), need exactly 1 parseable`); }
    else if (found.length) fails.push(`${p.url}: has SearchAction`);
  }
  rule(4, 'SearchAction JSON-LD on home only (parses)', pages.length, fails); }

// 5 breadcrumbs
{ const fails = []; let n = 0;
  for (const p of pages) { if (isHome(p) || BREADCRUMB_EXCEPTIONS.has(p.rel)) continue; n++;
    if (!blocks(stripComments(p.html), 'nav').some(isBreadcrumb)) fails.push(p.url + ': no Breadcrumb nav'); }
  rule(5, 'Breadcrumb on every page except home', n, fails); }

// 6 noindex + sitemap
{ const fails = []; let n = 0;
  const sm = fs.existsSync(path.join(DIST, 'sitemap.xml')) ? fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8') : '';
  if (!sm) fails.push('sitemap.xml missing');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => { try { return new URL(m[1].trim()).pathname; } catch { return m[1].trim(); } });
  const guarded = u => NOINDEX_PREFIXES.some(x => u === x || u.startsWith(x.endsWith('/') ? x : x + '/') || (!x.endsWith('/') && u.startsWith(x + '.')));
  for (const p of pages) { if (!guarded(p.url)) continue; n++;
    const c = (attr(robots(p.html), 'content') || '').toLowerCase();
    if (!/noindex/.test(c) || !/nofollow/.test(c)) fails.push(`${p.url}: robots='${c}' (need noindex,nofollow)`); }
  for (const l of locs) if (guarded(l)) fails.push(`sitemap lists ${l}`);
  if (n === 0) fails.push('no /account/, /cart or /checkout page found in dist to verify (cart.html exists? account/checkout not built)');
  rule(6, 'account/cart/checkout noindex,nofollow and not in sitemap', n, fails); }

// 7 one h1 + one canonical per indexable page
{ const fails = []; let n = 0;
  for (const p of pages) { if (!ALL && noindexed(p.html)) continue; n++;
    const h = stripComments(p.html).replace(/<script\b[\s\S]*?<\/script>/gi, '');
    const h1 = (h.match(/<h1\b/gi) || []).length;
    const can = (h.match(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/gi) || []).length;
    if (h1 !== 1 || can !== 1) fails.push(`${p.url}: h1=${h1} canonical=${can}`); }
  rule(7, 'Exactly one h1 and one canonical per indexable page', n, fails,
    n === 0 ? 'no indexable pages (all noindex); re-run with --all to test anyway' : ''); }

// 8 header once + identical
{ const fails = []; const groups = new Map();
  for (const p of pages) {
    if (HEADERLESS.has(p.rel)) continue;
    const hs = headerEls(p.html);
    const sh = hs.filter(x => /(class\s*=\s*["'][^"']*site-header|id\s*=\s*["']site-header["'])/i.test(x.match(/^<header\b[^>]*>/i)[0]));
    if (sh.length !== 1) { fails.push(`${p.url}: ${sh.length} site headers`); continue; }
    const norm = sh[0].replace(/\s+aria-current\s*=\s*("[^"]*"|'[^']*')/gi, '').replace(/\s+aria-current(?=[\s>])/gi, '');
    if (!groups.has(norm)) groups.set(norm, []); groups.get(norm).push(p.url);
  }
  if (groups.size > 1) { const g = [...groups.values()].sort((a, b) => b.length - a.length);
    fails.push(`${groups.size} distinct headers (majority variant on ${g[0].length} pages); outliers: ` + g.slice(1).map(x => x.join(' ')).join(' | ')); }
  rule(8, 'Header appears once and is identical across pages (ignoring aria-current)', pages.length, fails); }

let bad = 0;
console.log(`check-nav: ${DIST} (${pages.length} html pages)`);
for (const r of results) {
  const ok = r.fails.length === 0; if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  (${r.id}) ${r.title}  [${r.total} pages checked, ${r.fails.length} problem(s)]${r.note ? ' - ' + r.note : ''}`);
  for (const f of r.fails.slice(0, 8)) console.log('        ' + f);
  if (r.fails.length > 8) console.log(`        ... ${r.fails.length - 8} more`);
}
console.log(bad ? `\n${bad} rule(s) FAILED` : '\nAll rules passed');
process.exit(bad ? 1 : 0);
