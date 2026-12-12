// Zero-dependency build: copies src/ -> dist/, then pre-renders static pages from a catalog
// snapshot (DECISIONS D3, docs/seo/SEO-PLAN.md). See docs/build/PRERENDER.md.
//   CATALOG_PATH  catalog JSON (default data/catalog.sample.json, else data/catalog.json)
//   SITE_ENV      "preview" => noindex everything, robots Disallow /, no sitemap
//   PARTIALS_DIR  dir holding header.html + footer.html (default ./partials); shared chrome injected into every page
import { rmSync, cpSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const SITE = 'https://69shop.in';
const PREVIEW = process.env.SITE_ENV === 'preview';

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'src'), dist, { recursive: true });
console.log('Built src/ -> dist/');

const catalogPath = process.env.CATALOG_PATH
  ? resolve(process.env.CATALOG_PATH)
  : ['data/catalog.sample.json', 'data/catalog.json'].map((f) => join(root, f)).find(existsSync);
if (process.env.CATALOG_PATH && !existsSync(catalogPath)) { console.error('CATALOG_PATH not found: ' + catalogPath); process.exit(1); }
if (!catalogPath || !existsSync(catalogPath)) console.log('No catalog found: static pages only (header/footer still injected).');

// ---- taxonomy (docs/CATEGORIES.md). products.category is a leaf slug; pages exist per top-level. ----
const TOP = {
  clothing: { name: 'Clothing', leaves: ['t-shirts', 'shirts', 'hoodies', 'trousers', 'dresses-kurtas'] },
  footwear: { name: 'Footwear', leaves: ['sneakers', 'sandals', 'formal-shoes', 'boots'] },
  'beauty-grooming': { name: 'Beauty and Grooming', leaves: ['skincare', 'haircare', 'fragrance', 'grooming'] },
  'home-living': { name: 'Home and Living', leaves: ['decor', 'kitchen-dining', 'bedding-bath', 'lighting'] },
  electronics: { name: 'Electronics', leaves: [] },
};
const LEAF_TO_TOP = {};
for (const [t, v] of Object.entries(TOP)) { LEAF_TO_TOP[t] = t; for (const l of v.leaves) LEAF_TO_TOP[l] = t; }
const MIN_CAT = 3;

// ---- load + validate ----
const cat = catalogPath && existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')) : { sample: false, brands: [], products: [] };
const sample = cat.sample === true;
const brands = cat.brands || [], products = cat.products || [];
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function checkSlugs(list, kind) {
  const seen = new Set();
  for (const x of list) {
    if (!x.slug || !SLUG.test(x.slug) || x.slug.length > 60) err(`${kind} has bad slug: ${JSON.stringify(x.slug)}`);
    if (seen.has(x.slug)) err(`duplicate ${kind} slug: ${x.slug}`);
    seen.add(x.slug);
  }
}
checkSlugs(brands, 'brand');
checkSlugs(products, 'product');
const brandBySlug = new Map(brands.map((b) => [b.slug, b]));
for (const b of brands) {
  if (!b.name) err(`brand ${b.slug}: missing name`);
  if (!b.logo || !b.heroImage) err(`brand ${b.slug}: missing logo or heroImage`);
}
for (const p of products) {
  const w = `product ${p.slug}`;
  if (!p.name) err(`${w}: missing name`);
  if (!p.description) err(`${w}: missing description`);
  if (!Array.isArray(p.images) || !p.images.length) err(`${w}: no image`);
  if (!Number.isInteger(p.price) || p.price <= 0) err(`${w}: missing or non-integer price (paise)`);
  if (p.mrp !== undefined && (!Number.isInteger(p.mrp) || p.mrp < p.price)) err(`${w}: mrp must be integer paise >= price`);
  if (!brandBySlug.has(p.brandSlug)) err(`${w}: unknown brandSlug ${p.brandSlug}`);
  if (!p.category || !SLUG.test(p.category)) err(`${w}: bad category slug ${JSON.stringify(p.category)}`);
  else if (!LEAF_TO_TOP[p.category]) err(`${w}: category "${p.category}" is not in the taxonomy`);
}
if (errors.length) fail();

function fail() {
  console.error(`BUILD FAILED (${errors.length} error${errors.length > 1 ? 's' : ''}):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}

// ---- helpers ----
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tpl = (n) => readFileSync(join(root, 'scripts/templates', n + '.html'), 'utf8');
const render = (t, v) =>
  t.replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => v[k] ?? '').replace(/\{\{(\w+)\}\}/g, (_, k) => esc(v[k] ?? ''));
const rs = (paise) => (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const abs = (p) => (/^https?:/.test(p) ? p : SITE + p);
function trunc(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  return cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max).replace(/[ ,;:.-]+$/, '');
}
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const firstSentence = (s) => (s.match(/^.*?[.!?](\s|$)/)?.[0] || s).trim().replace(/[.!?]$/, '');

const hasCss = (f) => existsSync(join(root, 'src/css', f));
const extraCss = hasCss('pages.css') ? '<link rel="stylesheet" href="/css/pages.css">' : '';

const topCount = {};
for (const p of products) topCount[LEAF_TO_TOP[p.category]] = (topCount[LEAF_TO_TOP[p.category]] || 0) + 1;
const builtTops = Object.keys(TOP).filter((t) => (topCount[t] || 0) >= MIN_CAT);
for (const t of Object.keys(TOP)) if (!builtTops.includes(t)) warn(`category ${t} has ${topCount[t] || 0} product(s) (< ${MIN_CAT}): page not built`);

// ---- shared header/footer fragments (contract with partials/: only {{CATEGORY_MEGA_ITEMS}} and {{CATEGORY_DRAWER_ITEMS}}) ----
const LAUNCH = ['clothing', 'footwear', 'beauty-grooming', 'home-living', 'electronics'];
const MEGA_DESC = {
  clothing: 'T-shirts, shirts, hoodies, trousers and kurtas',
  footwear: 'Sneakers, sandals, formal shoes and boots',
  'beauty-grooming': 'Skincare, haircare, fragrance and grooming',
  'home-living': 'Decor, kitchen, bedding and lighting',
  electronics: 'Gadgets and accessories from verified brands',
};
function brandsFor(t) {
  const n = new Map();
  for (const p of products) if (LEAF_TO_TOP[p.category] === t) n.set(p.brandSlug, (n.get(p.brandSlug) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([s]) => brandBySlug.get(s)).filter(Boolean);
}
const catMega = LAUNCH.map((t, i) => {
  const num = String(i + 1).padStart(2, '0'), name = esc(TOP[t].name);
  if (!builtTops.includes(t)) return `<li class="mega__item mega__item--soon"><span class="mega__num" aria-hidden="true">${num}</span><span class="mega__name">${name}</span><span class="mega__soon">Coming soon</span></li>`;
  const bl = brandsFor(t).map((b) => `<li><a href="/b/${b.slug}/">${esc(b.name)}</a></li>`).join('');
  return `<li class="mega__item"><a class="mega__link" href="/c/${t}/"><span class="mega__num" aria-hidden="true">${num}</span><span class="mega__name">${name}</span><span class="mega__desc">${esc(MEGA_DESC[t])}</span></a><ul class="mega__brands">${bl}</ul></li>`;
}).join('\n');
const catDrawer = LAUNCH.map((t) => builtTops.includes(t)
  ? `<li><a href="/c/${t}/">${esc(TOP[t].name)}</a></li>`
  : `<li class="soon">${esc(TOP[t].name)} <span>coming soon</span></li>`).join('\n');

const pages = []; // {url, lastmod}
const titles = new Map(), descs = new Map();
function writePage(path, { title, description, robots, h1Count = 1, crumbs, ld: blocks, ogImage, ogAlt, body, preloadImg }) {
  if (!title) err(`${path}: missing title`);
  if (!description) err(`${path}: missing description`);
  if (title && title.length > 65) err(`${path}: title over 65 chars`);
  if (title && title.length > 60) warn(`${path}: title ${title.length} chars (>60)`);
  if (description && description.length > 160) err(`${path}: description over 160 chars`);
  if (description && description.length < 120) warn(`${path}: description ${description.length} chars (<120)`);
  for (const [m, k, v] of [[titles, 'title', title], [descs, 'description', description]]) {
    if (v && m.has(v)) err(`${path}: duplicate ${k} with ${m.get(v)}`);
    m.set(v, path);
  }
  const canonical = `${SITE}${path}`;
  const noindex = PREVIEW || sample || !!robots;
  const crumbList = [{ name: 'Home', url: '/' }, ...crumbs];
  const breadcrumb = `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>${crumbList
    .map((c, i) => (i === crumbList.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${c.url}">${esc(c.name)}</a></li>`))
    .join('')}</ol></nav>`;
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbList.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.url) })) };
  const html = render(tpl('layout'), {
    title, description, canonical, ogImage: abs(ogImage), ogImageAlt: ogAlt, extraCss, breadcrumb, body,
    robotsMeta: noindex ? `<meta name="robots" content="${robots || 'noindex'}">` : '',
    ribbon: sample ? '<div class="sample-ribbon" role="note">SAMPLE DATA: fake brands and products, not for sale</div>' : '',
    preload: preloadImg ? `<link rel="preload" as="image" href="${esc(preloadImg)}" fetchpriority="high">` : '',
    jsonld: [...blocks, bc].map(ld).join('\n'),
  });
  const dir = join(dist, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  return canonical;
}

const card = (p) => `<li><img src="${esc(p.images[0])}" alt="${esc(p.name)}" width="800" height="800" loading="lazy"><h3><a class="tap-link" href="/p/${p.slug}/">${esc(p.name)}</a></h3><p class="price">Rs ${rs(p.price)}</p></li>`;
const lastmodOf = (arr) => arr.map((x) => x.updatedAt).filter(Boolean).sort().pop();
const brandName = (p) => brandBySlug.get(p.brandSlug).name;
const counts = { category: 0, brand: 0, product: 0, directory: 0 };

// categories
for (const t of builtTops) {
  const list = products.filter((p) => LEAF_TO_TOP[p.category] === t);
  const name = TOP[t].name;
  const bn = [...new Set(list.map(brandName))];
  const min = Math.min(...list.map((p) => p.price));
  const bl = bn.length > 1 ? `${bn[0]}, ${bn[1]} and more` : bn[0];
  const description = trunc(`Shop ${list.length} ${name.toLowerCase()} products from ${bl}. Prices from Rs ${rs(min)}. Verified brands, delivery across India.`, 155);
  writePage(`/c/${t}/`, {
    title: trunc(`${name} from Verified Brands | 69Shop`, 60), description,
    crumbs: [{ name, url: `/c/${t}/` }],
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url: `${SITE}/c/${t}/`, inLanguage: 'en-IN' }],
    ogImage: list[0].images[0], ogAlt: list[0].name,
    body: render(tpl('category'), { h1: name, intro: `${list.length} products in ${name} from ${bn.length} verified brand${bn.length > 1 ? 's' : ''}.`, cards: list.map(card).join('\n') }),
  });
  pages.push({ url: `/c/${t}/`, lastmod: lastmodOf(list) });
  counts.category++;
}

// brand directory (SEO-PLAN: Home > Brands)
if (brands.length) {
  const description = trunc(`Browse ${brands.length} verified brands on 69Shop.in, from ${brands.slice(0, 3).map((b) => b.name).join(', ')} and more. Every seller is checked before listing.`, 155);
  writePage('/brands/', {
    title: 'All Brands | 69Shop', description, crumbs: [{ name: 'Brands', url: '/brands/' }],
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'All Brands', url: `${SITE}/brands/`, inLanguage: 'en-IN' }],
    ogImage: brands[0].heroImage, ogAlt: brands[0].name,
    body: render(tpl('brands'), { count: brands.length, items: brands.map((b) => `<li><img src="${esc(b.logo)}" alt="${esc(b.name)} logo" width="400" height="400" loading="lazy"><h3><a class="tap-link" href="/b/${b.slug}/">${esc(b.name)}</a></h3></li>`).join('\n') }),
  });
  pages.push({ url: '/brands/', lastmod: lastmodOf(brands) });
  counts.directory++;
}

// brands
for (const b of brands) {
  const list = products.filter((p) => p.brandSlug === b.slug);
  const first = b.story ? trunc(firstSentence(b.story), 120) + '.' : '';
  const description = trunc(first ? `${first} Shop ${list.length} products from ${b.name} on 69Shop.in.` : `Shop ${list.length} products from ${b.name}, a verified brand on 69Shop.in. Free tracking, delivery across India.`, 155);
  writePage(`/b/${b.slug}/`, {
    title: trunc(`${b.name}: Official Store in India | 69Shop`, 60) || '', description,
    crumbs: [{ name: 'Brands', url: '/brands/' }, { name: b.name, url: `/b/${b.slug}/` }],
    ld: [{ '@context': 'https://schema.org', '@type': 'Brand', '@id': `${SITE}/b/${b.slug}/#brand`, name: b.name, url: `${SITE}/b/${b.slug}/`, logo: abs(b.logo), image: abs(b.heroImage), description: trunc(b.story || '', 300) }],
    ogImage: b.heroImage, ogAlt: `${b.name} hero image`, preloadImg: b.heroImage,
    body: render(tpl('brand'), { h1: b.name, heroImage: b.heroImage, heroAlt: `${b.name} hero image`, story: b.story || '', count: list.length, name: b.name, cards: list.map(card).join('\n') }),
  });
  pages.push({ url: `/b/${b.slug}/`, lastmod: b.updatedAt });
  counts.brand++;
}

// products
const buildDate = new Date().toISOString().slice(0, 10);
const validUntil = `${+buildDate.slice(0, 4) + 1}${buildDate.slice(4)}`;
for (const p of products) {
  const b = brandBySlug.get(p.brandSlug), top = LEAF_TO_TOP[p.category];
  const pct = p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
  let title = `${p.name} by ${b.name} | 69Shop`;
  if (title.length > 60) title = `${p.name} by ${b.name}`;
  const mrpPart = pct ? ` (MRP Rs ${rs(p.mrp)}, ${pct}% off)` : '';
  const description = trunc(`Buy ${p.name} by ${b.name} for Rs ${rs(p.price)}${mrpPart}. ${firstSentence(p.description)}. Delivery across India.`, 155);
  const crumbs = [];
  if (builtTops.includes(top)) crumbs.push({ name: TOP[top].name, url: `/c/${top}/` });
  crumbs.push({ name: p.name, url: `/p/${p.slug}/` });
  const inStock = p.inStock !== false;
  writePage(`/p/${p.slug}/`, {
    title, description, crumbs, ogImage: p.images[0], ogAlt: p.name, preloadImg: p.images[0],
    ld: [{
      '@context': 'https://schema.org', '@type': 'Product', '@id': `${SITE}/p/${p.slug}/#product`, name: p.name,
      description: trunc(p.description, 5000), image: p.images.map(abs), sku: p.slug, category: TOP[top].name,
      brand: { '@type': 'Brand', '@id': `${SITE}/b/${b.slug}/#brand`, name: b.name }, url: `${SITE}/p/${p.slug}/`,
      offers: { '@type': 'Offer', url: `${SITE}/p/${p.slug}/`, priceCurrency: 'INR', price: (p.price / 100).toFixed(2), priceValidUntil: validUntil,
        itemCondition: 'https://schema.org/NewCondition', availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', seller: { '@type': 'Organization', name: b.name } },
    }],
    body: render(tpl('product'), {
      image: p.images[0], imageAlt: p.name, brandSlug: b.slug, brandName: b.name, name: p.name, price: rs(p.price), description: p.description,
      mrpHtml: pct ? ` <s>Rs ${rs(p.mrp)}</s> <span class="badge">${pct}% off</span>` : '',
      stockHtml: inStock ? 'In stock' : 'Out of stock',
      catLink: builtTops.includes(top) ? `<p><a class="tap-link" href="/c/${top}/">More in ${esc(TOP[top].name)}</a></p>` : '',
    }),
  });
  pages.push({ url: `/p/${p.slug}/`, lastmod: p.updatedAt });
  counts.product++;
}
// new arrivals: newest first (createdAt if present, else catalog order)
if (products.length) {
  const list = products.map((p, i) => [p, i]).sort((x, y) => (y[0].createdAt || '').localeCompare(x[0].createdAt || '') || x[1] - y[1]).map((x) => x[0]);
  writePage('/new/', {
    title: 'New Arrivals | 69Shop', description: `New arrivals on 69Shop.in: the latest ${list.length} products from verified brands across India, with prices and delivery details on every page.`,
    crumbs: [{ name: 'New arrivals', url: '/new/' }],
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'New arrivals', url: `${SITE}/new/`, inLanguage: 'en-IN' }],
    ogImage: list[0].images[0], ogAlt: list[0].name,
    body: render(tpl('category'), { h1: 'New arrivals', intro: `The latest ${list.length} products from verified brands.`, cards: list.map(card).join('\n') }),
  });
  pages.push({ url: '/new/', lastmod: lastmodOf(list) });
  counts.directory++;
}

// help + legal pages: one template, DRAFT notice, noindex,nofollow, no invented policy text
const draftP = (t) => `<p>${esc(t)}</p>`;
const INFO = [
  ['/help/shipping/', 'Help', '/help/', 'Shipping', draftP('Shipping details will be added here once the owner provides them.')],
  ['/help/returns/', 'Help', '/help/', 'Returns', '<h2>Draft, pending owner approval</h2><ul><li>Electronics: 7 days, replacement.</li><li>Clothing and footwear: 10 days.</li><li>Refurbished and open-box items are not sold.</li></ul><p>This is a draft, pending owner approval. Source: docs/POLICY-RETURNS-DRAFT.md.</p>'],
  ['/help/contact/', 'Help', '/help/', 'Contact', draftP('Support email to be added.')],
  ['/legal/terms/', 'Legal', '/legal/', 'Terms', draftP('Terms of use will be added here once the owner provides them.')],
  ['/legal/privacy/', 'Legal', '/legal/', 'Privacy', draftP('The privacy policy will be added here once the owner provides it.')],
];
for (const [path, sec, secUrl, name, content] of INFO) {
  writePage(path, {
    title: `${name} (draft) | 69Shop`, description: `${name} information for 69Shop.in. This page is a draft: the text comes from the owner and has not been written yet. It is not indexed.`,
    robots: 'noindex,nofollow', crumbs: [{ name: sec, url: secUrl }, { name, url: path }], ld: [], ogImage: '/assets/logo.png', ogAlt: '69Shop',
    body: render(tpl('info'), { h1: name, content }),
  });
}

// search: minimal client-side page + index (noindex, not in sitemap)
writeFileSync(join(dist, 'search-index.json'), JSON.stringify(products.map((p) => ({ name: p.name, brand: brandName(p), category: TOP[LEAF_TO_TOP[p.category]].name, url: `/p/${p.slug}/` }))));
writePage('/search/', {
  title: 'Search | 69Shop', description: 'Search products and brands on 69Shop.in. Search is basic for now: it only matches product names, brands and category names for the time being.',
  robots: 'noindex,nofollow', crumbs: [{ name: 'Search', url: '/search/' }], ld: [], ogImage: '/assets/logo.png', ogAlt: '69Shop',
  body: tpl('search'),
});

// home page = build-time copy of src/landing.html (src/index.html must not exist)
if (existsSync(join(root, 'src/index.html'))) err('src/index.html must not exist: dist/index.html is generated from src/landing.html');
{
  let h = readFileSync(join(root, 'src/landing.html'), 'utf8');
  const site = { '@context': 'https://schema.org', '@type': 'WebSite', name: '69Shop', url: SITE + '/', inLanguage: 'en-IN',
    potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/search/?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } };
  const head = `<link rel="canonical" href="${SITE}/">\n<meta property="og:url" content="${SITE}/">\n${ld(site)}\n`;
  if (!h.includes('</head>')) err('src/landing.html: no </head>');
  h = h.replace('</head>', head + '</head>');
  writeFileSync(join(dist, 'index.html'), h);
  if (!sample && !PREVIEW && /<meta name="robots"[^>]*noindex/.test(h)) warn('home page (src/landing.html) still has noindex: remove it, and the "(sample)" title/description, before launch');
  // landing.html is a design copy of the home page: canonical + og:url point at / so it is not a duplicate,
  // but the WebSite/SearchAction JSON-LD stays on the home page only (NAV-RULES rule 4, SEO-PLAN 3.2)
  const copyHead = `<link rel="canonical" href="${SITE}/">\n<meta property="og:url" content="${SITE}/">\n`;
  writeFileSync(join(dist, 'landing.html'), readFileSync(join(root, 'src/landing.html'), 'utf8').replace('</head>', copyHead + '</head>'));
}
if (errors.length) fail();

// ---- inject shared header/footer into every HTML page in dist ----
const partialsDir = process.env.PARTIALS_DIR ? resolve(process.env.PARTIALS_DIR) : join(root, 'partials');
const readPartial = (n) => { const f = join(partialsDir, n); if (!existsSync(f)) { err(`missing partial ${f}`); return ''; } return readFileSync(f, 'utf8'); };
const headerHtml = readPartial('header.html'), footerHtml = readPartial('footer.html');
if (errors.length) fail();
const fill = (h) => h.replace(/\{\{CATEGORY_MEGA_ITEMS\}\}/g, () => catMega).replace(/\{\{CATEGORY_DRAWER_ITEMS\}\}/g, () => catDrawer);
const EXEMPT = new Set(['lab/showroom.html']); // own dark surface, no site chrome
const NOINDEX_PAGES = (rel) => ['cart.html', 'checkout.html', 'order-confirmation.html'].includes(rel) || rel.startsWith('account/'); // never indexed, never in sitemap
const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
const setRobots = (h, v) => /<meta name="robots"[^>]*>/.test(h) ? h.replace(/<meta name="robots"[^>]*>/, `<meta name="robots" content="${v}">`) : h.replace('</head>', `<meta name="robots" content="${v}">\n</head>`);
let injected = 0;
for (const f of walk(dist).filter((f) => f.endsWith('.html'))) {
  const rel = f.slice(dist.length + 1);
  let h = readFileSync(f, 'utf8');
  if (NOINDEX_PAGES(rel)) h = setRobots(h, 'noindex,nofollow');
  else if (PREVIEW && !/<meta name="robots"[^>]*noindex/.test(h)) h = setRobots(h, 'noindex');
  if (EXEMPT.has(rel)) { writeFileSync(f, h); continue; }
  const nm = (h.match(/<!--HEADER-->/g) || []).length, nf = (h.match(/<!--FOOTER-->/g) || []).length;
  if (nm !== 1 || nf !== 1) { err(`${rel}: needs exactly one <!--HEADER--> and one <!--FOOTER--> marker (found ${nm}/${nf})`); continue; }
  if (/<header[\s>]|<footer[\s>]|class="site-(header|footer)/.test(h)) err(`${rel}: still contains an old inline header/footer; use the markers`);
  if (!/href="\/css\/header\.css"/.test(h) || !/src="\/js\/nav\.js"/.test(h)) err(`${rel}: missing /css/header.css link or /js/nav.js script`);
  h = h.replace('<!--HEADER-->', () => fill(headerHtml)).replace('<!--FOOTER-->', () => fill(footerHtml));
  writeFileSync(f, h);
  injected++;
}
// post-checks on the final HTML
for (const f of walk(dist).filter((f) => f.endsWith('.html'))) {
  const rel = f.slice(dist.length + 1);
  if (EXEMPT.has(rel)) continue;
  const h = readFileSync(f, 'utf8');
  if (/<!--(HEADER|FOOTER)-->/.test(h)) err(`${rel}: marker left unreplaced`);
  const tok = h.match(/\{\{\{?[A-Z_a-z]+\}?\}\}/); if (tok) err(`${rel}: token left unreplaced: ${tok[0]}`);
  const nh = (h.match(/<header[\s>]/g) || []).length, nf = (h.match(/<footer[\s>]/g) || []).length;
  if (nh !== 1 || nf !== 1) err(`${rel}: expected exactly one <header> and one <footer>, found ${nh}/${nf}`);
  if (NOINDEX_PAGES(rel) && !/<meta name="robots"[^>]*noindex,nofollow/.test(h)) err(`${rel}: must be noindex,nofollow`);
}
if (errors.length) fail();

// sitemap + robots
const total = pages.length;
if (!PREVIEW) {
  const urls = [{ url: '/' }, ...pages];
  for (const u of urls) if (/^\/(account|cart|checkout|order-confirmation|search)(\/|\.|$)/.test(u.url)) err(`sitemap must not list ${u.url}`);
  if (errors.length) fail();
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n${sample ? '<!-- SAMPLE DATA build: every listed page carries noindex; robots.txt disallows all -->\n' : ''}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u.url}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
}
writeFileSync(join(dist, 'robots.txt'), PREVIEW || sample
  ? 'User-agent: *\nDisallow: /\nDisallow: /account/\nDisallow: /cart\nDisallow: /checkout\nDisallow: /order-confirmation\n'
  : `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /brand-admin/\nDisallow: /account/\nDisallow: /cart\nDisallow: /checkout\nDisallow: /order-confirmation\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Pre-rendered from ${(catalogPath || 'no catalog').replace(root + '/', '')} (sample=${sample}, SITE_ENV=${process.env.SITE_ENV || 'unset'}${PREVIEW || sample ? ', noindex' : ''})`);
console.log(`  pages: ${total} (categories ${counts.category}, brands ${counts.brand}, brand directory ${counts.directory}, products ${counts.product}); sitemap URLs: ${PREVIEW ? 0 : total + 1}; header/footer injected into ${injected} pages`);
for (const w of warnings) console.warn('  warn: ' + w);
