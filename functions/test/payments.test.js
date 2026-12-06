import test from 'node:test';
import assert from 'node:assert/strict';
import { createCheckout, CheckoutError } from '../src/checkout.js';
import { handleWebhook } from '../src/webhook.js';
import { computeSignature, verifySignature } from '../src/signature.js';
import { makeFakeGateway } from '../src/gateway.fake.js';
import { computeTotals, assertPaise, rupeesToPaise, shippingFor } from '../src/pricing.js';
import { assertShop2, getStore } from '../src/db.js';

const SECRET = 'whsec_TEST_PLACEHOLDER';
const getSecret = async () => SECRET;
const ADDR = { name: 'A', phone: '9876543210', line1: 'x', city: 'Pune', state: 'MH', pincode: '411001' };

// In-memory store; transactions are serialised (models Firestore's atomicity) and enforce reads-before-writes.
function fakeStore(seed) {
  const data = structuredClone(seed);
  let chain = Promise.resolve(); let n = 0;
  const col = (c) => (data[c] ??= {});
  const s = {
    data,
    newId: () => `id${++n}`,
    getDocs: async (c, ids) => Object.fromEntries(ids.map((i) => [i, col(c)[i] ? structuredClone(col(c)[i]) : null])),
    set: async (c, id, d) => { col(c)[id] = structuredClone(d); },
    findCheckoutIdByOrderId: async (o) => Object.entries(col('checkouts')).find(([, v]) => v.razorpayOrderId === o)?.[0] ?? null,
    transaction(fn) {
      const run = chain.then(async () => {
        const pending = []; let wrote = false;
        const r = await fn({
          get: async (c, id) => { assert.ok(!wrote, 'read after write in transaction'); return col(c)[id] ? structuredClone(col(c)[id]) : null; },
          set: (c, id, d) => { wrote = true; pending.push(() => { col(c)[id] = structuredClone(d); }); },
          update: (c, id, d) => { wrote = true; pending.push(() => { assert.ok(col(c)[id]); Object.assign(col(c)[id], structuredClone(d)); }); },
        });
        pending.forEach((f) => f());
        return r;
      });
      chain = run.catch(() => {});
      return run;
    },
  };
  return s;
}
const seed = () => ({
  brands: { b1: { status: 'active' }, b2: { status: 'active' }, b3: { status: 'pending' } },
  products: {
    shirt: { brandId: 'b1', status: 'active', name: 'Shirt', category: 'clothing', price: 50000, mrp: 60000, variants: [{ sku: 's-m', stock: 5 }] },
    shoe: { brandId: 'b2', status: 'active', name: 'Shoe', category: 'footwear', price: 70001, mrp: 80000, variants: [{ sku: 'sh-9', stock: 5 }] },
    last: { brandId: 'b1', status: 'active', name: 'Last', category: 'home', price: 30000, mrp: 30000, variants: [{ sku: 'l', stock: 1 }] },
    refurb: { brandId: 'b1', status: 'active', name: 'Phone', category: 'electronics', condition: 'refurbished', compliance: { verified: true }, price: 90000, mrp: 90000, variants: [{ sku: 'r', stock: 3 }] },
    oldtag: { brandId: 'b1', status: 'active', name: 'Cam', category: 'home', tags: ['Open-Box'], price: 90000, mrp: 90000, variants: [{ sku: 'o', stock: 3 }] },
    draft: { brandId: 'b1', status: 'draft', name: 'D', category: 'home', price: 100, mrp: 100, variants: [{ sku: 'd', stock: 3 }] },
    unverified: { brandId: 'b1', status: 'active', name: 'Buds', category: 'electronics', price: 100, mrp: 100, variants: [{ sku: 'u', stock: 3 }] },
    pendingbrand: { brandId: 'b3', status: 'active', name: 'P', category: 'home', price: 100, mrp: 100, variants: [{ sku: 'p', stock: 3 }] },
  },
});
const cart = (...a) => a.map(([productId, sku, qty]) => ({ productId, sku, qty }));
const mk = () => { const store = fakeStore(seed()); const gateway = makeFakeGateway(); return { store, gateway, deps: { store, gateway } }; };
const event = (type, orderId, amount, id = 'pay_1') => JSON.stringify({ event: type, payload: { payment: { entity: { id, order_id: orderId, amount, currency: 'INR' } } } });
const send = (deps, body, { sig = computeSignature(body, SECRET), eventId = 'evt_1' } = {}) =>
  handleWebhook({ rawBody: body, signature: sig, eventId, getSecret }, deps);

test('bad signature is rejected and changes nothing', async () => {
  const { store, deps } = mk();
  const c = await createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 1]), address: ADDR }, deps);
  const body = event('payment.captured', c.razorpayOrderId, c.amount);
  for (const sig of ['deadbeef', computeSignature(body, 'wrong'), '', null, 'z'.repeat(64)]) {
    assert.equal((await send(deps, body, { sig })).status, 401);
  }
  assert.equal((await handleWebhook({ rawBody: body, signature: computeSignature(body, ''), getSecret: async () => '' }, deps)).status, 401);
  assert.equal((await send(deps, body + ' ', { sig: computeSignature(body, SECRET) })).status, 401, 'tampered body');
  assert.equal(store.data.checkouts[c.checkoutId].status, 'created');
  assert.equal(store.data.orders, undefined);
  assert.equal(verifySignature(body, computeSignature(body, SECRET), SECRET), true);
});

test('replayed event does not create a second order or double-decrement', async () => {
  const { store, deps } = mk();
  const c = await createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 2]), address: ADDR }, deps);
  const body = event('payment.captured', c.razorpayOrderId, c.amount);
  assert.equal((await send(deps, body)).body.paid, true);
  const again = await send(deps, body); // same event id
  assert.equal(again.body.duplicate, true);
  const other = await send(deps, body, { eventId: 'evt_2' }); // new event id, same payment
  assert.equal(other.body.duplicate, true);
  const noId = await send(deps, body, { eventId: undefined });
  assert.equal(noId.status, 200);
  assert.equal(Object.keys(store.data.orders).length, 1);
  assert.equal(store.data.products.shirt.variants[0].stock, 3);
});

test('tampered client price/total is ignored; server price is charged', async () => {
  const { store, deps } = mk();
  const c = await createCheckout({ uid: 'u', items: [{ productId: 'shirt', sku: 's-m', qty: 1, price: 1, total: 1 }], address: ADDR, total: 1 }, deps);
  assert.equal(c.amount, 50000 + 9900); // 500 + flat shipping placeholder
  assert.equal(deps.gateway.orders[0].amount, c.amount);
  assert.equal(store.data.checkouts[c.checkoutId].lines[0].price, 50000);
  // price changes after checkout: the snapshot still governs the paid order
  store.data.products.shirt.price = 99999;
  await send(deps, event('payment.captured', c.razorpayOrderId, c.amount));
  assert.equal(Object.values(store.data.orders)[0].items[0].price, 50000);
});

test('webhook amount mismatch goes to review, no order', async () => {
  const { store, deps } = mk();
  const c = await createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 1]), address: ADDR }, deps);
  const r = await send(deps, event('payment.captured', c.razorpayOrderId, 100));
  assert.equal(r.body.review, 'amount_mismatch');
  assert.equal(store.data.orders, undefined);
  assert.equal(store.data.products.shirt.variants[0].stock, 5);
});

test('last-unit race: two checkouts for one unit, one order, stock never negative, loser refunded', async () => {
  const { store, deps } = mk();
  const c1 = await createCheckout({ uid: 'u1', items: cart(['last', 'l', 1]), address: ADDR }, deps);
  const c2 = await createCheckout({ uid: 'u2', items: cart(['last', 'l', 1]), address: ADDR }, deps); // both pass: no reservation
  const [r1, r2] = await Promise.all([
    send(deps, event('payment.captured', c1.razorpayOrderId, c1.amount, 'pay_1'), { eventId: 'e1' }),
    send(deps, event('payment.captured', c2.razorpayOrderId, c2.amount, 'pay_2'), { eventId: 'e2' }),
  ]);
  assert.equal([r1, r2].filter((r) => r.body.paid).length, 1);
  assert.equal([r1, r2].filter((r) => r.body.needsRefund).length, 1);
  assert.equal(store.data.products.last.variants[0].stock, 0);
  assert.equal(Object.keys(store.data.orders).length, 1);
  assert.equal(deps.gateway.refunds.length, 1);
  assert.equal(deps.gateway.refunds[0].amount, c2.amount);
  // a third checkout is now refused
  await assert.rejects(createCheckout({ uid: 'u3', items: cart(['last', 'l', 1]), address: ADDR }, deps), (e) => e.code === 'out-of-stock');
});

test('per-brand split totals add up to the paid amount', async () => {
  const { store, deps } = mk();
  const c = await createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 1], ['shoe', 'sh-9', 1], ['last', 'l', 1]), address: ADDR }, deps);
  // b1: 50000+30000=80000 (<=99900 -> +9900); b2: 70001 (+9900)
  assert.equal(c.amount, 80000 + 9900 + 70001 + 9900);
  await send(deps, event('payment.captured', c.razorpayOrderId, c.amount));
  const orders = Object.values(store.data.orders);
  assert.equal(orders.length, 2);
  assert.equal(orders.reduce((a, o) => a + o.total, 0), c.amount);
  for (const o of orders) { assert.equal(o.subtotal + o.shipping, o.total); assert.equal(o.items.reduce((a, i) => a + i.price * i.qty, 0), o.subtotal); }
  assert.deepEqual(Object.keys(store.data.orders).sort(), [`${c.checkoutId}_b1`, `${c.checkoutId}_b2`]);
});

test('free shipping above Rs 999 per brand, flat otherwise', () => {
  assert.equal(shippingFor(99900), 9900);
  assert.equal(shippingFor(99901), 0);
  const t = computeTotals([{ brandId: 'a', price: 100000, qty: 1 }, { brandId: 'b', price: 100, qty: 1 }]);
  assert.equal(t.total, 100000 + 100 + 9900);
});

test('refurbished, open-box, draft, unverified electronics, inactive brand are rejected', async () => {
  const { deps } = mk();
  for (const [p, s] of [['refurb', 'r'], ['oldtag', 'o'], ['draft', 'd'], ['unverified', 'u'], ['pendingbrand', 'p'], ['nope', 'x'], ['shirt', 'bad-sku']]) {
    await assert.rejects(createCheckout({ uid: 'u', items: cart([p, s, 1]), address: ADDR }, deps), CheckoutError, p);
  }
  assert.equal(deps.gateway.orders.length, 0);
});

test('floats, negatives, strings, huge numbers rejected', async () => {
  const { deps } = mk();
  for (const q of [1.5, 0, -1, '1', NaN, Infinity, 11, 2 ** 60]) {
    await assert.rejects(createCheckout({ uid: 'u', items: [{ productId: 'shirt', sku: 's-m', qty: q }], address: ADDR }, deps), (e) => e.code === 'invalid-argument', String(q));
  }
  for (const v of [99.5, -1, '5', NaN, 2 ** 60]) assert.throws(() => assertPaise(v));
  assert.throws(() => computeTotals([{ brandId: 'a', price: 10.5, qty: 1 }]));
  // a product with a float price in the DB is refused too
  const { store, deps: d2 } = mk(); store.data.products.shirt.price = 99.5;
  await assert.rejects(createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 1]), address: ADDR }, d2), (e) => e.code === 'failed-precondition');
  assert.equal(rupeesToPaise('999.5'), 99950); assert.equal(rupeesToPaise('0.07'), 7);
  assert.throws(() => rupeesToPaise('9.999')); assert.throws(() => rupeesToPaise(9.99));
});

test('payment.failed marks failed but never downgrades a paid checkout', async () => {
  const { store, deps } = mk();
  const c = await createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 1]), address: ADDR }, deps);
  await send(deps, event('payment.failed', c.razorpayOrderId, c.amount, 'pay_f'), { eventId: 'f1' });
  assert.equal(store.data.checkouts[c.checkoutId].status, 'failed');
  const c2 = await createCheckout({ uid: 'u', items: cart(['shirt', 's-m', 1]), address: ADDR }, deps);
  await send(deps, event('payment.captured', c2.razorpayOrderId, c2.amount), { eventId: 'p2' });
  await send(deps, event('payment.failed', c2.razorpayOrderId, c2.amount, 'pay_late'), { eventId: 'f2' });
  assert.equal(store.data.checkouts[c2.checkoutId].status, 'paid');
});

test('db.js refuses the default database', async () => {
  assert.equal(assertShop2('shop2'), 'shop2');
  for (const id of ['(default)', '', undefined, 'shop1']) assert.throws(() => assertShop2(id));
  await assert.rejects(getStore({}, '(default)'));
});
