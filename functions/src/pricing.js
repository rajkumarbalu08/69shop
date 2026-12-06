// Money helpers: integer paise only. No floats anywhere.
export const FREE_SHIPPING_ABOVE_PAISE = 99900; // free when brand subtotal > Rs 999 (docs: "free above Rs 999")
// PLACEHOLDER flat fee: owner has not set the rate (PLAN: shipping rates decision pending). Override via config.
export const DEFAULT_SHIPPING_FLAT_PAISE = 9900;
export const MAX_QTY = 10;
export const MAX_LINES = 50;

export function assertPaise(n, label = 'amount') {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) {
    throw new MoneyError(`${label} must be a non-negative integer number of paise`);
  }
  return n;
}
export function assertQty(n) {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 1 || n > MAX_QTY) {
    throw new MoneyError(`qty must be an integer 1..${MAX_QTY}`);
  }
  return n;
}
export class MoneyError extends Error { constructor(m) { super(m); this.name = 'MoneyError'; this.code = 'invalid-argument'; } }

export function addPaise(...xs) { return xs.reduce((a, x) => a + assertPaise(x), 0); }
export function mulPaise(price, qty) { return assertPaise(assertPaise(price, 'price') * assertQty(qty), 'line total'); }

// "999" or "999.50" -> 99950 using string maths only.
export function rupeesToPaise(str) {
  if (typeof str !== 'string' || !/^\d{1,9}(\.\d{1,2})?$/.test(str)) throw new MoneyError('rupees must be a decimal string');
  const [r, p = ''] = str.split('.');
  return Number(r) * 100 + Number((p + '00').slice(0, 2));
}
export function formatRupees(paise) {
  assertPaise(paise);
  return `Rs ${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;
}

export function shippingFor(subtotal, cfg = {}) {
  assertPaise(subtotal, 'subtotal');
  const above = cfg.freeAbove ?? FREE_SHIPPING_ABOVE_PAISE;
  const flat = assertPaise(cfg.flat ?? DEFAULT_SHIPPING_FLAT_PAISE, 'flat shipping');
  return subtotal > above ? 0 : flat;
}

// lines: [{brandId, price, qty, ...}] -> per-brand breakdown and grand total. Shipping applied per brand
// (each brand ships its own parcel, DATA-MODEL s3).
export function computeTotals(lines, cfg = {}) {
  const byBrand = new Map();
  for (const l of lines) {
    const b = byBrand.get(l.brandId) ?? { brandId: l.brandId, items: [], subtotal: 0 };
    b.items.push(l);
    b.subtotal = addPaise(b.subtotal, mulPaise(l.price, l.qty));
    byBrand.set(l.brandId, b);
  }
  const brands = [...byBrand.values()].map((b) => {
    const shipping = shippingFor(b.subtotal, cfg);
    return { ...b, shipping, total: addPaise(b.subtotal, shipping) };
  });
  const subtotal = addPaise(...brands.map((b) => b.subtotal));
  const shipping = addPaise(...brands.map((b) => b.shipping));
  return { brands, subtotal, shipping, total: addPaise(subtotal, shipping) };
}
