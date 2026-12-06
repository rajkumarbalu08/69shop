import { createHmac, timingSafeEqual } from 'node:crypto';

// Razorpay webhook: hex HMAC-SHA256 of the RAW request body with the webhook secret.
export function computeSignature(rawBody, secret) {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifySignature(rawBody, signature, secret) {
  if (!secret || typeof secret !== 'string') return false;
  if (typeof signature !== 'string' || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  if (!(typeof rawBody === 'string' || Buffer.isBuffer(rawBody))) return false;
  const a = Buffer.from(computeSignature(rawBody, secret), 'hex');
  const b = Buffer.from(signature, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
