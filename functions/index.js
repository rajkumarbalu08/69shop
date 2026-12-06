// Thin Cloud Functions wrappers. All logic lives in src/ and is tested without Firebase.
// Secrets are referenced by NAME only (set later by the owner with `firebase functions:secrets:set`). Not deployed from here.
import { initializeApp } from 'firebase-admin/app';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { getStore } from './src/db.js';
import { createCheckout, CheckoutError } from './src/checkout.js';
import { handleWebhook } from './src/webhook.js';

const app = initializeApp();
const RZP_KEY_ID = defineSecret('RAZORPAY_KEY_ID');
const RZP_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const RZP_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');
const REGION = 'asia-south1';

async function realGateway() {
  const { default: Razorpay } = await import('razorpay'); // optional dependency, dynamic
  const rz = new Razorpay({ key_id: RZP_KEY_ID.value(), key_secret: RZP_KEY_SECRET.value() });
  return {
    createOrder: (o) => rz.orders.create(o),
    refund: ({ paymentId, amount }) => rz.payments.refund(paymentId, { amount }),
  };
}

export const createCheckoutFn = onCall({ region: REGION, secrets: [RZP_KEY_ID, RZP_KEY_SECRET] }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'sign in required');
  try {
    return await createCheckout({ uid: req.auth.uid, items: req.data?.items, address: req.data?.address },
      { store: await getStore(app), gateway: await realGateway() });
  } catch (e) {
    if (e instanceof CheckoutError || e?.code === 'invalid-argument') throw new HttpsError(e.code, e.message, e.detail);
    throw new HttpsError('internal', 'checkout failed');
  }
});

export const razorpayWebhook = onRequest({ region: REGION, secrets: [RZP_KEY_ID, RZP_KEY_SECRET, RZP_WEBHOOK_SECRET] }, async (req, res) => {
  if (req.method !== 'POST') { res.status(405).end(); return; }
  const out = await handleWebhook(
    { rawBody: req.rawBody, signature: req.get('x-razorpay-signature'), eventId: req.get('x-razorpay-event-id'), getSecret: async () => RZP_WEBHOOK_SECRET.value() },
    { store: await getStore(app), gateway: await realGateway().catch(() => null) }); // refund is best-effort
  res.status(out.status).json(out.body);
});
