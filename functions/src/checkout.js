import { computeTotals, assertQty, MAX_LINES, MoneyError, assertPaise } from './pricing.js';

export class CheckoutError extends Error {
  constructor(code, message, detail) { super(message); this.name = 'CheckoutError'; this.code = code; this.detail = detail; }
}
const BAD_CONDITIONS = ['refurbished', 'open-box', 'openbox', 'used', 'renewed', 'second-hand'];

export function isRefurbished(p) {
  const hay = [p.condition, ...(Array.isArray(p.tags) ? p.tags : [])].filter((x) => typeof x === 'string').map((x) => x.toLowerCase());
  return hay.some((x) => BAD_CONDITIONS.includes(x)) || p.refurbished === true;
}

function validateAddress(a) {
  const ok = a && typeof a === 'object' && ['name', 'phone', 'line1', 'city', 'state', 'pincode'].every((k) => typeof a[k] === 'string' && a[k].trim() && a[k].length <= 200)
    && /^\d{6}$/.test(a.pincode) && /^\d{10}$/.test(a.phone);
  if (!ok) throw new CheckoutError('invalid-argument', 'address needs name, 10-digit phone, line1, city, state, 6-digit pincode');
  return { name: a.name, phone: a.phone, line1: a.line1, line2: typeof a.line2 === 'string' ? a.line2 : '', city: a.city, state: a.state, pincode: a.pincode };
}

// Pure-ish: all I/O through injected store + gateway. Client prices are NEVER read.
export async function createCheckout({ uid, items, address }, { store, gateway, now = () => new Date(), config = {} }) {
  if (typeof uid !== 'string' || !uid) throw new CheckoutError('unauthenticated', 'sign in required');
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_LINES) throw new CheckoutError('invalid-argument', `cart must have 1..${MAX_LINES} lines`);
  const addr = validateAddress(address);

  // Validate + merge duplicates (productId+sku). Only productId, sku, qty are read from the client.
  const want = new Map();
  for (const it of items) {
    if (!it || typeof it.productId !== 'string' || typeof it.sku !== 'string') throw new CheckoutError('invalid-argument', 'item needs productId and sku');
    try { assertQty(it.qty); } catch (e) { throw new CheckoutError('invalid-argument', e.message); }
    const k = `${it.productId}\u0000${it.sku}`;
    const prev = want.get(k);
    want.set(k, { productId: it.productId, sku: it.sku, qty: (prev?.qty ?? 0) + it.qty });
  }

  const products = await store.getDocs('products', [...want.values()].map((w) => w.productId));
  const brandIds = [...new Set(Object.values(products).filter(Boolean).map((p) => p.brandId))];
  const brands = await store.getDocs('brands', brandIds);

  const lines = [];
  for (const w of want.values()) {
    const p = products[w.productId];
    const fail = (code, msg) => { throw new CheckoutError(code, msg, { productId: w.productId, sku: w.sku }); };
    if (!p) fail('not-found', 'product not found');
    if (p.status !== 'active') fail('unavailable', 'product not available');
    if (isRefurbished(p)) fail('unavailable', 'refurbished and open-box items are not sold');
    if (brands[p.brandId]?.status !== 'active') fail('unavailable', 'brand not active');
    if (p.category === 'electronics' && p.compliance?.verified !== true) fail('unavailable', 'electronics compliance not verified');
    const v = (p.variants ?? []).find((x) => x.sku === w.sku);
    if (!v) fail('not-found', 'variant not found');
    try { assertPaise(p.price, 'price'); } catch (e) { fail('failed-precondition', 'product has an invalid price'); }
    if (p.price <= 0) fail('failed-precondition', 'product has an invalid price');
    if (!Number.isSafeInteger(v.stock) || v.stock < w.qty) fail('out-of-stock', 'insufficient stock');
    lines.push({ productId: w.productId, sku: w.sku, name: String(p.name), brandId: p.brandId, price: p.price, qty: w.qty });
  }

  const totals = computeTotals(lines, config);
  const checkoutId = store.newId('checkouts');
  const order = await gateway.createOrder({ amount: totals.total, currency: 'INR', receipt: checkoutId, notes: { checkoutId, uid } });
  await store.set('checkouts', checkoutId, {
    uid, address: addr, currency: 'INR', total: totals.total, subtotal: totals.subtotal, shipping: totals.shipping,
    lines, brands: totals.brands.map((b) => ({ brandId: b.brandId, subtotal: b.subtotal, shipping: b.shipping, total: b.total })),
    razorpayOrderId: order.id, status: 'created', createdAt: now(),
  });
  return { checkoutId, razorpayOrderId: order.id, amount: totals.total, currency: 'INR' };
}
