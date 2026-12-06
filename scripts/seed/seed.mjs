#!/usr/bin/env node
// 69Shop.in seed script (zero dependencies, Node 22).
// Validates brand/product templates against docs/DATA-MODEL.md and
// docs/CATEGORIES.md, then prints (DRY RUN) the exact documents it would
// write to the NAMED Firestore database `shop2` (D12). It never contacts any
// network or cloud. There is NO working write mode: --commit refuses.
// See docs/SEED.md.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATABASE_ID = 'shop2'; // D12: never the (default) database.

// docs/CATEGORIES.md rev 3 (D13): exactly five launch categories.
// products.category = leaf slug for the first four, 'electronics' for electronics.
const LAUNCH_CATEGORIES = {
  clothing: ['t-shirts', 'shirts', 'hoodies', 'trousers', 'dresses-kurtas'],
  footwear: ['sneakers', 'sandals', 'formal-shoes', 'boots'],
  'beauty-grooming': ['skincare', 'haircare', 'fragrance', 'grooming'],
  'home-living': ['decor', 'kitchen-dining', 'bedding-bath', 'lighting'],
  electronics: [],
};
const ELECTRONICS_GROUPS = ['audio', 'mobiles-accessories', 'computing', 'cameras', 'smart-home', 'wearables'];
const LEAF_TO_TOP = new Map();
for (const [top, leaves] of Object.entries(LAUNCH_CATEGORIES)) for (const l of leaves) LEAF_TO_TOP.set(l, top);
LEAF_TO_TOP.set('electronics', 'electronics');

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BRAND_STATUS = ['pending', 'active', 'suspended'];
const PRODUCT_STATUS = ['draft', 'active'];
const WARRANTY_TYPES = ['brand', 'seller', 'none'];
const TS = { __serverTimestamp: true }; // placeholder: real write would use FieldValue.serverTimestamp()

function usage(code) {
  const msg = `Usage: node scripts/seed/seed.mjs [--brands <file>] [--products <file>] [--out <file>]
  Default: DRY RUN. Validates templates and prints the documents that WOULD be
  written to Firestore database '${DATABASE_ID}' as JSON on stdout.
  --out <file>   write the dry-run JSON to a file instead (use scripts/seed/out/, gitignored)
  --commit       NOT IMPLEMENTED (needs owner approval and Dax). Exits non-zero.
Exit codes: 0 ok, 1 validation errors, 2 usage/read error, 3 --commit refused.`;
  (code ? console.error : console.log)(msg);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = {
    brands: join(HERE, 'brands.template.json'),
    products: join(HERE, 'products.template.json'),
    out: null,
    commit: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--commit') opts.commit = true;
    else if (a === '--help' || a === '-h') usage(0);
    else if (a === '--brands' || a === '--products' || a === '--out') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) { console.error(`Missing value for ${a}`); usage(2); }
      opts[a.slice(2)] = resolve(v);
    } else { console.error(`Unknown argument: ${a}`); usage(2); }
  }
  return opts;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`ERROR reading ${file}: ${e.message}`);
    process.exit(2);
  }
}

// Remove keys starting with "_" (recursively): template comments, never written.
function stripUnderscore(v) {
  if (Array.isArray(v)) return v.map(stripUnderscore);
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (!k.startsWith('_')) o[k] = stripUnderscore(x);
    return o;
  }
  return v;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isInt = (v) => Number.isInteger(v);

// Rupees -> integer paise. Accepts up to 2 decimals; rejects anything else.
function toPaise(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees) || rupees < 0) return null;
  const paise = Math.round(rupees * 100);
  if (Math.abs(paise - rupees * 100) > 1e-6) return null; // more than 2 decimals
  return paise;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.commit) {
    console.error('not implemented: needs owner approval and Dax');
    process.exit(3);
  }

  const errors = [];
  const warnings = [];
  const err = (where, msg) => errors.push(`${where}: ${msg}`);
  const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

  const brandsFile = stripUnderscore(readJson(opts.brands));
  const productsFile = stripUnderscore(readJson(opts.products));
  const brands = brandsFile.brands;
  const products = productsFile.products;
  if (!Array.isArray(brands)) err(opts.brands, '"brands" must be an array');
  if (!Array.isArray(products)) err(opts.products, '"products" must be an array');

  const writes = [];
  const brandIds = new Map(); // id -> status
  const brandSlugs = new Set();

  // ---- brands ----
  const BRAND_KEYS = new Set(['id', 'slug', 'name', 'story', 'heroImage', 'logo', 'status', 'ownerUid', 'city', 'policy', 'isSample', 'private']);
  for (const [i, b] of (Array.isArray(brands) ? brands : []).entries()) {
    const w = `brands[${i}]${b && b.id ? ` (${b.id})` : ''}`;
    if (!isObj(b)) { err(w, 'must be an object'); continue; }
    for (const k of Object.keys(b)) if (!BRAND_KEYS.has(k)) err(w, `unknown field "${k}"`);
    if ('gstin' in b) err(w, 'gstin must be inside "private", never on the public brand doc (D10)');
    for (const f of ['id', 'slug', 'name', 'story', 'heroImage', 'logo', 'status', 'ownerUid', 'city']) {
      if (!isStr(b[f])) err(w, `required string "${f}" missing or empty`);
    }
    if (isStr(b.id)) {
      if (!SLUG_RE.test(b.id)) err(w, `id "${b.id}" must be a lowercase hyphenated slug`);
      if (brandIds.has(b.id)) err(w, `duplicate brand id "${b.id}"`);
    }
    if (isStr(b.slug)) {
      if (!SLUG_RE.test(b.slug)) err(w, `slug "${b.slug}" must match ${SLUG_RE}`);
      if (brandSlugs.has(b.slug)) err(w, `duplicate brand slug "${b.slug}"`);
      brandSlugs.add(b.slug);
    }
    if (isStr(b.story) && b.story.length > 5000) err(w, 'story longer than 5000 chars');
    if (isStr(b.status) && !BRAND_STATUS.includes(b.status)) err(w, `status must be one of ${BRAND_STATUS.join('|')}`);
    if (!isObj(b.policy) || !isStr(b.policy.shipping) || !isStr(b.policy.returns)) err(w, 'policy {shipping, returns} required (strings)');
    if (isStr(b.ownerUid) && b.ownerUid.startsWith('REPLACE_')) warn(w, 'ownerUid is a placeholder; must be a real Auth UID before commit');
    if (b.isSample === true) warn(w, 'isSample=true: QA data only, never launch with it');
    if ('isSample' in b && typeof b.isSample !== 'boolean') err(w, 'isSample must be boolean');

    let privateDoc = null;
    if (b.private !== undefined) {
      if (!isObj(b.private)) err(w, '"private" must be an object');
      else {
        for (const k of Object.keys(b.private)) if (k !== 'gstin') err(w, `private.${k} not allowed (rules allow only gstin)`);
        if (b.private.gstin !== undefined && (typeof b.private.gstin !== 'string' || b.private.gstin.length !== 15)) {
          err(w, 'private.gstin must be a 15-char string');
        }
        privateDoc = { ...b.private, updatedAt: TS };
      }
    }
    if (isStr(b.id)) brandIds.set(b.id, b.status);

    const { id, private: _p, ...pub } = b;
    writes.push({ path: `brands/${id}`, data: { ...pub, createdAt: TS, updatedAt: TS } });
    if (privateDoc) writes.push({ path: `brands/${id}/private/details`, data: privateDoc });
  }

  // ---- products ----
  const PRODUCT_KEYS = new Set(['id', 'brandId', 'slug', 'name', 'description', 'category', 'tags', 'priceRupees', 'mrpRupees',
    'images', 'variants', 'status', 'model3d', 'specs', 'warranty', 'gstRate', 'hsn', 'compliance', 'returnPolicy',
    'gtin', 'model', 'mpn', 'isSample']);
  const productIds = new Set();
  const productSlugsPerBrand = new Set();
  const skus = new Set();
  for (const [i, p] of (Array.isArray(products) ? products : []).entries()) {
    const w = `products[${i}]${p && p.id ? ` (${p.id})` : ''}`;
    if (!isObj(p)) { err(w, 'must be an object'); continue; }
    for (const k of Object.keys(p)) if (!PRODUCT_KEYS.has(k)) err(w, `unknown field "${k}"`);
    if ('price' in p || 'mrp' in p) err(w, 'use priceRupees/mrpRupees in templates (script converts to paise)');
    for (const f of ['id', 'brandId', 'slug', 'name', 'description', 'category', 'status']) {
      if (!isStr(p[f])) err(w, `required string "${f}" missing or empty`);
    }
    if (isStr(p.id)) {
      if (!SLUG_RE.test(p.id)) err(w, `id "${p.id}" must be a lowercase hyphenated slug`);
      if (productIds.has(p.id)) err(w, `duplicate product id "${p.id}"`);
      productIds.add(p.id);
    }
    if (isStr(p.slug)) {
      if (!SLUG_RE.test(p.slug)) err(w, `slug "${p.slug}" must match ${SLUG_RE}`);
      const key = `${p.brandId}/${p.slug}`;
      if (productSlugsPerBrand.has(key)) err(w, `duplicate slug "${p.slug}" for brand ${p.brandId}`);
      productSlugsPerBrand.add(key);
    }
    if (isStr(p.brandId)) {
      if (!brandIds.has(p.brandId)) err(w, `brandId "${p.brandId}" not found in brands file`);
      else if (p.status === 'active' && brandIds.get(p.brandId) !== 'active') warn(w, 'active product of a non-active brand will not be exported');
    }
    if (isStr(p.status) && !PRODUCT_STATUS.includes(p.status)) err(w, `status must be one of ${PRODUCT_STATUS.join('|')}`);

    // Money
    const price = toPaise(p.priceRupees);
    const mrp = toPaise(p.mrpRupees);
    if (price === null) err(w, 'priceRupees must be a non-negative number with at most 2 decimals');
    else if (price === 0) err(w, 'priceRupees must be > 0');
    if (mrp === null) err(w, 'mrpRupees must be a non-negative number with at most 2 decimals');
    if (price !== null && mrp !== null && mrp < price) err(w, `mrp (${mrp} paise) must be >= price (${price} paise)`);

    // Category (docs/CATEGORIES.md)
    const top = LEAF_TO_TOP.get(p.category);
    if (isStr(p.category) && !top) {
      const hint = LAUNCH_CATEGORIES[p.category] ? ` (use a leaf slug: ${LAUNCH_CATEGORIES[p.category].join(', ')})` : '';
      err(w, `category "${p.category}" is not a launch category leaf${hint}`);
    }
    if (p.tags !== undefined && (!Array.isArray(p.tags) || !p.tags.every(isStr))) err(w, 'tags must be string[]');
    if (top === 'electronics') {
      const groups = (Array.isArray(p.tags) ? p.tags : []).filter((t) => ELECTRONICS_GROUPS.includes(t));
      if (groups.length !== 1) err(w, `electronics needs exactly one group tag from: ${ELECTRONICS_GROUPS.join(', ')}`);
      // Warranty: brand is warranty-responsible (D13).
      if (p.warranty === undefined) {
        if (p.status === 'active') err(w, 'electronics requires warranty {months, type:"brand", provider}');
        else warn(w, 'electronics draft has no warranty; required before it can go active');
      } else if (!isObj(p.warranty)) err(w, 'warranty must be an object');
      else {
        if (p.warranty.type !== 'brand') err(w, `electronics warranty.type must be "brand" (D13), got ${JSON.stringify(p.warranty.type)}`);
        if (!isInt(p.warranty.months) || p.warranty.months < 0) err(w, 'warranty.months must be a non-negative integer');
        if (!isStr(p.warranty.provider)) err(w, 'warranty.provider required');
      }
      if (p.status === 'active' && !(isObj(p.compliance) && p.compliance.verified === true)) {
        warn(w, 'active electronics without compliance.verified=true; admin must confirm BIS/WPC is not needed');
      }
    } else if (p.warranty !== undefined) {
      if (!isObj(p.warranty) || !WARRANTY_TYPES.includes(p.warranty.type)) err(w, `warranty.type must be one of ${WARRANTY_TYPES.join('|')}`);
    }
    if (p.compliance !== undefined && isObj(p.compliance) && 'verified' in p.compliance && p.compliance.verified === true) {
      warn(w, 'compliance.verified=true in a seed file; must come from admin review, not the template');
    }

    // GST: never hardcode or default a rate (D10/D13). Pass through only if supplied.
    if (p.gstRate !== undefined) {
      if (typeof p.gstRate !== 'number' || !Number.isFinite(p.gstRate) || p.gstRate < 0 || p.gstRate > 100) err(w, 'gstRate must be a percent number');
      else warn(w, 'gstRate supplied; must be CA-confirmed from HSN (open item D13.4)');
    }

    // Images, variants
    if (!Array.isArray(p.images) || p.images.length === 0 || !p.images.every(isStr)) err(w, 'images must be a non-empty string[]');
    else if (p.images.length > 10) err(w, 'max 10 images');
    if (!Array.isArray(p.variants) || p.variants.length === 0) err(w, 'variants must be a non-empty array');
    else for (const [j, v] of p.variants.entries()) {
      const vw = `${w}.variants[${j}]`;
      if (!isObj(v)) { err(vw, 'must be an object'); continue; }
      if (!isStr(v.sku)) err(vw, 'sku required');
      else if (skus.has(v.sku)) err(vw, `duplicate sku "${v.sku}"`);
      else skus.add(v.sku);
      if (!isInt(v.stock) || v.stock < 0) err(vw, 'stock must be a non-negative integer');
      if (v.size !== undefined && !isStr(v.size)) err(vw, 'size must be a string');
      if (v.attrs !== undefined && !isObj(v.attrs)) err(vw, 'attrs must be an object');
      if (v.size === undefined && v.attrs === undefined) err(vw, 'needs size or attrs');
    }
    if (p.specs !== undefined) {
      if (!isObj(p.specs)) err(w, 'specs must be an object');
      else {
        if (Object.keys(p.specs).length > 40) err(w, 'specs: max 40 keys');
        for (const [k, v] of Object.entries(p.specs)) {
          if (k.length > 40) err(w, `specs key "${k}" longer than 40 chars`);
          if (!['string', 'number', 'boolean'].includes(typeof v)) err(w, `specs "${k}" must be string|number|bool`);
          else if (String(v).length > 200) err(w, `specs "${k}" value longer than 200 chars`);
        }
      }
    }
    if (p.isSample === true) warn(w, 'isSample=true: QA data only, never launch with it');

    const { id, priceRupees, mrpRupees, ...rest } = p;
    writes.push({ path: `products/${id}`, data: { ...rest, price, mrp, createdAt: TS, updatedAt: TS } });
  }

  for (const x of warnings) console.error(`WARN  ${x}`);
  if (errors.length) {
    for (const x of errors) console.error(`ERROR ${x}`);
    console.error(`\nValidation FAILED: ${errors.length} error(s), ${warnings.length} warning(s). Nothing written.`);
    process.exit(1);
  }

  const plan = {
    mode: 'DRY_RUN',
    database: DATABASE_ID,
    note: `Nothing was written. A real run must use getFirestore(app, '${DATABASE_ID}'), never (default). __serverTimestamp = FieldValue.serverTimestamp().`,
    counts: { brands: brandIds.size, products: productIds.size, documents: writes.length },
    writes,
  };
  const json = JSON.stringify(plan, null, 2) + '\n';
  if (opts.out) {
    mkdirSync(dirname(opts.out), { recursive: true });
    writeFileSync(opts.out, json);
    console.error(`DRY RUN OK: ${writes.length} documents for database '${DATABASE_ID}' written to ${opts.out}`);
  } else {
    process.stdout.write(json);
    console.error(`DRY RUN OK: ${writes.length} documents for database '${DATABASE_ID}'. Nothing written.`);
  }
}

main();
