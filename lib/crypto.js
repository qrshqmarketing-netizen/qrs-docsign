import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Ids that are safe in URLs and file names
export const newId = (bytes = 9) => randomBytes(bytes).toString('base64url');

// A signing link carries a random token; only its hash is stored, so a copy of the stored data can't be used to sign.
export const newToken = () => randomBytes(24).toString('base64url');
export const sha256 = (data) => createHash('sha256').update(data).digest('hex');

export function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function hmac(secret, value) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}
