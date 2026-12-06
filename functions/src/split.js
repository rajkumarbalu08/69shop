// Group paid lines by brand; one order per brand. Deterministic order ids make replays harmless.
export function splitOrders(checkoutId, checkout, { paymentId, now }) {
  const byBrand = new Map();
  for (const l of checkout.lines) {
    if (!byBrand.has(l.brandId)) byBrand.set(l.brandId, []);
    byBrand.get(l.brandId).push({ productId: l.productId, sku: l.sku, name: l.name, price: l.price, qty: l.qty });
  }
  const orders = checkout.brands.map((b) => ({
    id: `${checkoutId}_${b.brandId}`,
    data: {
      checkoutId, uid: checkout.uid, brandId: b.brandId, items: byBrand.get(b.brandId) ?? [],
      subtotal: b.subtotal, shipping: b.shipping, total: b.total, status: 'paid', paymentId,
      address: checkout.address, createdAt: now, updatedAt: now,
    },
  }));
  const sum = orders.reduce((a, o) => a + o.data.total, 0);
  if (sum !== checkout.total) throw new Error(`split mismatch: ${sum} != ${checkout.total}`);
  return orders;
}

// Returns {ok, shortages}. Reads must already have happened; products = {id: doc}. Never lets stock go below 0.
export function applyStock(products, lines) {
  const next = {};
  const shortages = [];
  for (const l of lines) {
    const p = next[l.productId] ?? (products[l.productId] && { ...products[l.productId], variants: products[l.productId].variants.map((v) => ({ ...v })) });
    const v = p?.variants.find((x) => x.sku === l.sku);
    if (!v || !Number.isSafeInteger(v.stock) || v.stock < l.qty) { shortages.push({ productId: l.productId, sku: l.sku }); continue; }
    v.stock -= l.qty;
    next[l.productId] = p;
  }
  return { ok: shortages.length === 0, shortages, next };
}
