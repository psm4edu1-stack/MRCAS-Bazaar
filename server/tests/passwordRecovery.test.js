/**
 * P2 recovery checklist and handoff. Run from server with
 * npm test -- passwordRecovery passwordResetPostgres. Use synthetic mail only.
 *
 * Delivery evidence
 * The owner confirmed receipt of the earlier authorized Resend message.
 * HTTP 401 applied to the subsequent status lookup only. No P2 email was sent.
 *
 * Local startup
 * - Start with an approved sandbox or explicitly opt into local demo mode.
 *   The recovery file does not select a database or enable demo mode.
 * - Development reads server/.env.mvp.local for missing mail settings only.
 *   RESET_TEST_ENABLED must be explicitly supplied outside that file.
 *   Without authorization leave delivery disabled. Tests mock fetch.
 *
 * Render / Resend readiness
 * - Configure NODE_ENV=production, server-only RESEND_API_KEY, verified RESET_FROM,
 *   RESET_ORIGIN as the exact HTTPS customer origin without a trailing slash,
 *   and RESET_TEST_TO as the one authorized registered inbox. No VITE_ secrets.
 * - Keep RESET_TEST_ENABLED false pending approval. This implementation supports
 *   one inbox only. General delivery requires separate review and authorization.
 * - Verify sender domain authentication, sending permissions and bounce handling.
 *   Confirm SPA fallback for /reset-password, no fragment logging or tracking,
 *   origin restrictions, proxy IP handling and effective shared rate limits
 *   before scaling beyond a single API process.
 *
 * D2 PostgreSQL contract
 * - Preserve shopper ID, normalized email, salt and password_hash. Use base.sql,
 *   reset.sql and the complete runtime.sql prerequisites in a disposable target.
 *   Verify a non-owner runtime login can read/insert/update/delete reset rows,
 *   update shoppers and revoke sessions. Deny direct public access.
 * - password_resets has one row per shopper, a unique SHA-256 hex digest and
 *   bigint expiry in epoch milliseconds. Never persist the raw token.
 * - Keep conditional DELETE RETURNING, password change and owner session deletion
 *   on one transaction connection. Local PostgreSQL 18.4 passed rollback on
 *   denied session deletion, replay denial and second-owner isolation.
 *   Repeat on the hosted sandbox with verified TLS and managed role policies.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { market } from '../src/store/market.js';
import reset, {localRecoveryDefaults} from '../src/routes/reset.js';
import customers from '../src/routes/customer.routes.js';

const app = express();
app.use(express.json());
app.use('/customer', customers);
app.use('/reset', reset);
const agent = request.agent(app);
const send = (path, body) => agent.post(path).set('X-MRCAS','shop').send(body);
const email = 'inbox@example.invalid';
const mail = vi.fn(async () => ({ ok:true, json: async () => ({ id: randomUUID() }) }));
function configure() {
  vi.stubGlobal('fetch', mail);
  vi.stubEnv('RESET_TEST_ENABLED', 'true');
  vi.stubEnv('RESET_ORIGIN', 'https://preview.example.invalid');
  vi.stubEnv('RESET_FROM', 'sender@example.invalid');
  vi.stubEnv('RESET_TEST_TO', email);
  vi.stubEnv('RESEND_API_KEY', randomUUID());
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  mail.mockClear();
});

it('reads only recovery defaults in development and never reads the MVP file in hosted production or tests', () => {
  const read = vi.fn(() => [
    'RESET_FROM=sender@example.invalid', 'RESET_TEST_TO=inbox@example.invalid',
    'RESET_ORIGIN=http://localhost:5173', 'RESEND_API_KEY='+randomUUID(),
    'RESET_TEST_ENABLED=true', 'MARKET_POSTGRES=true', 'RAZORPAY_TEST_ENABLED=true'
  ].join('\n'));
  for (const mode of ['production','test',undefined]) expect(localRecoveryDefaults(mode,read)).toEqual({});
  expect(read).not.toHaveBeenCalled();
  const defaults = localRecoveryDefaults('development',read);
  expect(read.mock.calls[0][0].pathname.endsWith('/server/.env.mvp.local')).toBe(true);
  expect(Object.keys(defaults).sort()).toEqual(['RESEND_API_KEY','RESET_FROM','RESET_ORIGIN','RESET_TEST_TO']);
  expect(defaults.RESET_TEST_TO).toBe(email);
  expect(localRecoveryDefaults('development',()=>{throw Object.assign(Error(),{code:'ENOENT'});})).toEqual({});
});

it('rejects insecure or malformed origins and empty credentials before contacting Resend', async () => {
  configure();
  for (const origin of ['http://example.invalid','https://example.invalid/path','https://example.invalid?ref=1','not-a-url']) {
    vi.stubEnv('RESET_ORIGIN',origin);
    await send('/reset/request',{email}).expect(503);
  }
  vi.stubEnv('RESET_ORIGIN','https://preview.example.invalid');
  vi.stubEnv('RESEND_API_KEY','');
  await send('/reset/request',{email}).expect(503);
  expect(mail).not.toHaveBeenCalled();
});

it('fails closed when delivery is not enabled or the request lacks the shopper header', async () => {
  vi.stubEnv('RESET_TEST_ENABLED', 'false');
  await send('/reset/request', { email }).expect(503);
  await request(app).post('/reset/request').send({ email }).expect(403);
});

it('issues a single-use link for only the registered test inbox and revokes sessions', async () => {
  configure();
  const db = market();
  const password = randomUUID();
  const unknown = await send('/reset/request', {email}).expect(202);
  await new Promise(resolve => setImmediate(resolve));
  expect(mail).not.toHaveBeenCalled();
  await send('/customer/register', {email, password}).expect(200);
  const other = request.agent(app);
  await other.post('/customer/login').set('X-MRCAS','shop').send({email,password}).expect(200);
  const outside = await send('/reset/request', {email:'unapproved@example.invalid'}).expect(202);
  expect(outside.body).toEqual(unknown.body);
  const issued = await send('/reset/request', {email}).expect('Cache-Control','no-store').expect(202);
  expect(issued.body).toEqual(unknown.body);
  await vi.waitFor(() => expect(mail).toHaveBeenCalledTimes(1));
  const sent = index => JSON.parse(mail.mock.calls[index][1].body);
  const link = index => sent(index).text.split('#')[1].split('\n')[0];
  expect(sent(0).to).toEqual([email]);
  expect(sent(0).text.includes(password)).toBe(false);
  expect(sent(0).text.includes('https://preview.example.invalid/reset-password#')).toBe(true);
  const saved = db.prepare('SELECT digest,expires FROM password_resets').get();
  expect(saved.digest === createHash('sha256').update(link(0)).digest('hex')).toBe(true);
  expect(saved.expires-Date.now()).toBeGreaterThan(14*60000);
  expect(saved.expires-Date.now()).toBeLessThanOrEqual(15*60000);
  const next = randomUUID();
  const change = (token, overrides = {}) => send('/reset/confirm', { token, password:next, confirmation:next, ...overrides });
  await change(randomBytes(32).toString('hex')).expect(400);
  await change(link(0), {password:'short',confirmation:'short'}).expect(400);
  await change(link(0), {confirmation:randomUUID()}).expect(400);
  db.prepare('UPDATE password_resets SET expires=?').run(Date.now()-1);
  await change(link(0)).expect(400);
  await send('/reset/request', {email}).expect(202);
  await vi.waitFor(() => expect(mail).toHaveBeenCalledTimes(2));
  // Interrupt the last write to prove password, token and sessions roll back together.
  const before = db.prepare('SELECT password_hash FROM shoppers WHERE email=?').get(email);
  db.exec("CREATE TEMP TRIGGER fail_revoke BEFORE DELETE ON sessions BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
  try {
    await change(link(1)).expect(503);
    expect(db.prepare('SELECT password_hash FROM shoppers WHERE email=?').get(email).password_hash === before.password_hash).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS n FROM password_resets').get().n).toBe(1);
  } finally {
    db.exec('DROP TRIGGER fail_revoke');
  }
  await change(link(1)).expect(200);
  await change(link(1)).expect(400);
  expect((await agent.get('/customer/session')).body.user).toBeNull();
  expect((await other.get('/customer/session')).body.user).toBeNull();
  await send('/customer/login', {email,password}).expect(401);
  await send('/customer/login', {email,password:next}).expect(200);
  expect((await agent.get('/customer/session')).body.user.email).toBe(email);
  for(let i=0;i<3;i++)await change(link(1)).expect(400);
  await change(link(1)).expect(429);
  mail.mockResolvedValueOnce({ok:false});
  const warning=vi.spyOn(console,'warn').mockImplementation(()=>{});
  try {
    const failed = await send('/reset/request', {email}).expect(202);
    expect(failed.body).toEqual(unknown.body);
    await vi.waitFor(()=>expect(warning).toHaveBeenCalledWith('Password reset delivery unavailable.'));
    expect(db.prepare('SELECT COUNT(*) AS n FROM password_resets').get().n).toBe(0);
  } finally {
    warning.mockRestore();
  }
  await send('/reset/request', {email}).expect(429);
}, 30000);
