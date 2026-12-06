// Zero-dependency build: copies src/ -> dist/, then pre-renders static pages from a catalog
// snapshot (DECISIONS D3, docs/seo/SEO-PLAN.md). See docs/build/PRERENDER.md.
//   CATALOG_PATH  catalog JSON (default data/catalog.sample.json, else data/catalog.json)
//   SITE_ENV      "preview" => noindex everything, robots Disallow /, no sitemap
import { rmSync, cpSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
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
if (!catalogPath || !existsSync(catalogPath)) {
  console.log('No catalog found, skipping pre-render.');
  process.exit(0);
}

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
const cat = JSON.parse(readFileSync(catalogPath, 'utf8'));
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
const navCats = builtTops.map((t) => `<a href="/c/${t}/">${esc(TOP[t].name)}</a>`).join('');

const pages = []; // {url, lastmod}
const titles = new Map(), descs = new Map();
function writePage(path, { title, description, h1Count = 1, crumbs, ld: blocks, ogImage, ogAlt, body, preloadImg }) {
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
  const noindex = PREVIEW || sample;
  const crumbList = [{ name: 'Home', url: '/' }, ...crumbs];
  const breadcrumb = `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>${crumbList
    .map((c, i) => (i === crumbList.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${c.url}">${esc(c.name)}</a></li>`))
    .join('')}</ol></nav>`;
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbList.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.url) })) };
  const html = render(tpl('layout'), {
    title, description, canonical, ogImage: abs(ogImage), ogImageAlt: ogAlt, extraCss, navCats, breadcrumb, body,
    robotsMeta: noindex ? '<meta name="robots" content="noindex">' : '',
    ribbon: sample ? '<div class="sample-ribbon" role="note">SAMPLE DATA: fake brands and products, not for sale</div>' : '',
    preload: preloadImg ? `<link rel="preload" as="image" href="${esc(preloadImg)}" fetchpriority="high">` : '',
    jsonld: [...blocks, bc].map(ld).join('\n'),
  });
  const dir = join(dist, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  return canonical;
}

const card = (p) => `<li><img src="${esc(p.images[0])}" alt="${esc(p.name)}" width="800" height="800" loading="lazy"><h3><a href="/p/${p.slug}/">${esc(p.name)}</a></h3><p class="price">Rs ${rs(p.price)}</p></li>`;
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
    body: render(tpl('brands'), { count: brands.length, items: brands.map((b) => `<li><img src="${esc(b.logo)}" alt="${esc(b.name)} logo" width="400" height="400" loading="lazy"><h3><a href="/b/${b.slug}/">${esc(b.name)}</a></h3></li>`).join('\n') }),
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
      catLink: builtTops.includes(top) ? `<p><a href="/c/${top}/">More in ${esc(TOP[top].name)}</a></p>` : '',
    }),
  });
  pages.push({ url: `/p/${p.slug}/`, lastmod: p.updatedAt });
  counts.product++;
}
if (errors.length) fail();

// sitemap + robots
const total = pages.length;
if (!PREVIEW) {
  const urls = [{ url: '/' }, ...pages];
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n${sample ? '<!-- SAMPLE DATA build: every listed page carries noindex; robots.txt disallows all -->\n' : ''}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u.url}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
}
writeFileSync(join(dist, 'robots.txt'), PREVIEW || sample
  ? 'User-agent: *\nDisallow: /\n'
  : `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /brand-admin/\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Pre-rendered from ${catalogPath.replace(root + '/', '')} (sample=${sample}, SITE_ENV=${process.env.SITE_ENV || 'unset'}${PREVIEW || sample ? ', noindex' : ''})`);
console.log(`  pages: ${total} (categories ${counts.category}, brands ${counts.brand}, brand directory ${counts.directory}, products ${counts.product}); sitemap URLs: ${PREVIEW ? 0 : total + 1}`);
for (const w of warnings) console.warn('  warn: ' + w);
