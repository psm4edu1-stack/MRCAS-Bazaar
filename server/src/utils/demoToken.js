import crypto from 'node:crypto';
import { env } from '../config/env.js';

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signDemoToken(admin, ttlHours = 24) {
  // Defense in depth: even if a code path reaches this helper in production,
  // it must never mint a demo administrator session.
  if (!env.allowDemo) {
    throw new Error('Demo authentication is disabled in this environment.');
  }
  const payload = {
    sub: admin.id,
    email: admin.email,
    mode: 'demo',
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', env.DEMO_AUTH_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyDemoToken(token) {
  if (!env.allowDemo) return null;
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', env.DEMO_AUTH_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encoded));
    if (!payload?.sub || payload.mode !== 'demo' || Date.now() > Number(payload.exp)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
