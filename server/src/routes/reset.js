import {contactEmail} from '../store/shopperIdentity.js';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { createHash, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { env } from '../config/env.js';
import { market } from '../store/market.js';
import { pool, transaction } from '../store/postgres.js';

const router = Router();
const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');
const lifetime = 15 * 60 * 1000;
const email = z.string().trim().toLowerCase().max(254).email().refine(contactEmail);
const password = z.string().min(12).max(128);
const reset = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/), password, confirmation: password,
}).strict().refine(data => data.password === data.confirmation);
const invalid = 'The reset link is invalid or expired. Request another link.';
const unavailable = 'Password recovery is temporarily unavailable.';

// Only the recovery route can see these local defaults. Never populate process.env
// from the MVP file or use it to opt into a database, payment mode or mail delivery.
const mailFields = ['RESEND_API_KEY', 'RESET_FROM', 'RESET_TEST_TO', 'RESET_ORIGIN'];
export function localRecoveryDefaults(mode, read) {
  if (mode !== 'development') return {};
  try {
    const parsed = parse(read(new URL('../../.env.mvp.local', import.meta.url)));
    return Object.fromEntries(mailFields.map(name => [name, parsed[name]]));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Local recovery configuration unavailable.');
    return {};
  }
}
const defaults = env.stagingAdmin || env.isProduction || process.env.NODE_ENV === 'production'
  ? {} : localRecoveryDefaults(env.NODE_ENV, readFileSync);

// Delivery is gated to one registered test mailbox. Never redirect another user's link.
function testConfig() {
  if (process.env.RESET_TEST_ENABLED !== 'true') return null;
  // An explicitly empty hosting value also overrides the local setting.
  const { RESET_ORIGIN, RESET_FROM, RESET_TEST_TO, RESEND_API_KEY } =
    Object.fromEntries(mailFields.map(name => [name, process.env[name] ?? defaults[name]]));
  if (!RESEND_API_KEY?.trim() || /\s/.test(RESEND_API_KEY)) return null;
  const from = email.safeParse(RESET_FROM);
  const to = email.safeParse(RESET_TEST_TO);
  if (!from.success || !to.success || !URL.canParse(RESET_ORIGIN)) return null;
  const url = new URL(RESET_ORIGIN);
  const local = !env.isProduction && ['localhost','127.0.0.1'].includes(url.hostname) && url.protocol === 'http:';
  if (url.origin !== RESET_ORIGIN || (url.protocol !== 'https:' && !local)) return null;
  return { from: from.data, to: to.data, origin: url.origin, key: RESEND_API_KEY };
}

// Local reset links expire on restart. No changes to the existing SQLite schema.
function local() {
  const db = market();
  db.exec('CREATE TEMP TABLE IF NOT EXISTS password_resets (shopper TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL)');
  return db;
}

async function issue(config, address) {
  if (address !== config.to) return;
  const token = randomBytes(32).toString('hex');
  const key = digest(token);
  const now = Date.now();
  const values = [key, now + lifetime, address, now + lifetime - 60000];
  // Replace the old link at most once per minute even across API workers.
  const created = pool
    ? (await pool.query(`INSERT INTO bazaar.password_resets AS r (shopper,digest,expires)
        SELECT id,$1,$2 FROM bazaar.shoppers WHERE email=$3
        ON CONFLICT (shopper) DO UPDATE SET digest=excluded.digest, expires=excluded.expires
        WHERE r.expires <= $4`, values)).rowCount
    : local().prepare(`INSERT INTO password_resets SELECT id,?,? FROM shoppers WHERE email=?
        ON CONFLICT (shopper) DO UPDATE SET digest=excluded.digest, expires=excluded.expires
        WHERE password_resets.expires <= ?`).run(...values).changes;
  if (!created) return;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: config.from, to: [config.to], subject: 'Reset your MRCAS Bazaar password',
        text: 'Use this link within 15 minutes to choose a new password.\n' +
          config.origin + '/reset-password#' + token + '\nIf you did not request this, ignore this email.',
      }),
    });
    if (!response.ok || !(await response.json()).id) throw new Error();
  } catch {
    if (pool) await pool.query('DELETE FROM bazaar.password_resets WHERE digest=$1', [key]);
    else local().prepare('DELETE FROM password_resets WHERE digest=?').run(key);
    throw new Error();
  }
}

async function consume(key, salt, hash, address) {
  if (pool) return transaction(async client => {
    const { rows } = await client.query(`DELETE FROM bazaar.password_resets
      WHERE digest=$1 AND expires>$2 RETURNING shopper`, [key, Date.now()]);
    if (!rows.length) return false;
    const owner = rows[0].shopper;
    const updated = await client.query('UPDATE bazaar.shoppers SET salt=$1,password_hash=$2 WHERE id=$3 AND email=$4',
      [salt, hash, owner, address]);
    if (updated.rowCount !== 1) throw new Error();
    await client.query('DELETE FROM bazaar.sessions WHERE shopper=$1', [owner]);
    return true;
  });
  const db = local();
  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db.prepare('DELETE FROM password_resets WHERE digest=? AND expires>? RETURNING shopper').get(key, Date.now());
    if (!row) return false;
    if (!db.prepare('UPDATE shoppers SET salt=?,password_hash=? WHERE id=? AND email=?')
      .run(salt, hash, row.shopper, address).changes) throw new Error();
    db.prepare('DELETE FROM sessions WHERE shopper=?').run(row.shopper);
    db.exec('COMMIT');
    return true;
  } finally { if (db.isTransaction) db.exec('ROLLBACK'); }
}

router.use((req, res, next) => {
  res.set('Cache-Control','no-store');
  if (!req.is('application/json') || req.get('X-MRCAS') !== 'shop')
    return res.status(403).json({ message: 'Unsupported request.' });
  res.locals.delivery = testConfig();
  if (!res.locals.delivery) return res.status(503).json({ message: unavailable });
  next();
});

const limit = count => rateLimit({
  windowMs: lifetime, limit: count, message: { message: 'Please try again in 15 minutes.' },
});
router.post('/request', limit(5), (req, res) => {
  const parsed = z.object({ email }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address.' });
  res.status(202).json({ message: 'If the address is eligible, check your inbox for a link valid for 15 minutes.' });
  // Respond before looking up the account or contacting the provider.
  setImmediate(() => issue(res.locals.delivery, parsed.data.email)
    .catch(() => console.warn('Password reset delivery unavailable.')));
});

let hashing = false;
router.post('/confirm', limit(10), async (req, res) => {
  const parsed = reset.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Check the reset link and enter matching passwords of 12 to 128 characters.' });
  const key = digest(parsed.data.token);
  try {
    const valid = pool
      ? (await pool.query('SELECT 1 FROM bazaar.password_resets WHERE digest=$1 AND expires>$2', [key, Date.now()])).rowCount
      : local().prepare('SELECT 1 FROM password_resets WHERE digest=? AND expires>?').get(key, Date.now());
    if (!valid) return res.status(400).json({ message: invalid });
    if (hashing) return res.status(503).json({ message: 'Please retry shortly.' });
    hashing = true;
    const salt = randomBytes(24).toString('hex');
    let hash;
    try {
      hash = await derive(parsed.data.password, salt, 64, { N:131072, r:8, p:1, maxmem:192*1024*1024 });
    } finally { hashing = false; }
    if (!await consume(key, salt, hash.toString('hex'), res.locals.delivery.to))
      return res.status(400).json({ message: invalid });
    res.json({ message: 'Password updated. Sign in again with your new password.' });
  } catch {
    res.status(503).json({ message: unavailable });
  }
});
export default router;
