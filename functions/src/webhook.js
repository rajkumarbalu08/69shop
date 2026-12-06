import { createHash } from 'node:crypto';
import { verifySignature } from './signature.js';
import { splitOrders, applyStock } from './split.js';

// Returns {status, body}. rawBody must be the exact bytes Razorpay sent. getSecret is an injected async getter.
export async function handleWebhook({ rawBody, signature, eventId, getSecret }, { store, gateway, now = () => new Date() }) {
  const secret = await getSecret();
  if (!verifySignature(rawBody, signature, secret)) return { status: 401, body: { error: 'bad signature' } };

  let evt;
  try { evt = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody); } catch { return { status: 400, body: { error: 'bad json' } }; }
  const type = evt?.event;
  const pay = evt?.payload?.payment?.entity;
  if (!['payment.captured', 'payment.failed'].includes(type)) return { status: 200, body: { ignored: type ?? null } };
  if (!pay || typeof pay.order_id !== 'string' || typeof pay.id !== 'string') return { status: 400, body: { error: 'bad payload' } };

  const evId = eventId || createHash('sha256').update(rawBody).digest('hex');
  const checkoutId = await store.findCheckoutIdByOrderId(pay.order_id);
  if (!checkoutId) return { status: 200, body: { ignored: 'unknown order' } }; // 200 so Razorpay stops retrying

  const result = await store.transaction(async (tx) => {
    // ---- all reads first ----
    if (await tx.get('webhookEvents', evId)) return { duplicate: true };
    const co = await tx.get('checkouts', checkoutId);
    if (!co) return { ignored: 'no checkout' };
    const seen = { type, paymentId: pay.id, checkoutId, at: now() };

    if (type === 'payment.failed') {
      if (co.status === 'created') tx.update('checkouts', checkoutId, { status: 'failed', failedPaymentId: pay.id });
      tx.set('webhookEvents', evId, seen);
      return { failed: true };
    }
    // payment.captured
    if (co.status !== 'created') { tx.set('webhookEvents', evId, seen); return { duplicate: true, state: co.status }; }
    if (pay.amount !== co.total || pay.currency !== co.currency) {
      tx.update('checkouts', checkoutId, { status: 'review', reason: 'amount_mismatch', paymentId: pay.id });
      tx.set('webhookEvents', evId, seen);
      return { review: 'amount_mismatch' };
    }
    const ids = [...new Set(co.lines.map((l) => l.productId))];
    const products = {};
    for (const id of ids) products[id] = await tx.get('products', id);
    // ---- writes ----
    const stock = applyStock(products, co.lines);
    if (!stock.ok) {
      tx.update('checkouts', checkoutId, { status: 'needs_refund', reason: 'out_of_stock', paymentId: pay.id, shortages: stock.shortages });
      tx.set('webhookEvents', evId, seen);
      return { needsRefund: true, amount: co.total };
    }
    const t = now();
    for (const o of splitOrders(checkoutId, co, { paymentId: pay.id, now: t })) tx.set('orders', o.id, o.data);
    for (const [id, p] of Object.entries(stock.next)) tx.update('products', id, { variants: p.variants, updatedAt: t });
    tx.update('checkouts', checkoutId, { status: 'paid', paymentId: pay.id, paidAt: t });
    tx.set('webhookEvents', evId, seen);
    return { paid: true };
  });

  if (result.needsRefund && gateway?.refund) {
    try {
      const r = await gateway.refund({ paymentId: pay.id, amount: result.amount });
      await store.transaction(async (tx) => { await tx.get('checkouts', checkoutId); tx.update('checkouts', checkoutId, { status: 'refunded', refundId: r.id }); });
    } catch { /* stays needs_refund for admin */ }
  }
  return { status: 200, body: result };
}
