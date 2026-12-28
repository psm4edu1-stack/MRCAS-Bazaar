import { afterEach, expect, it, vi } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { market } from '../src/store/market.js';
import reset from '../src/routes/reset.js';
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
  const issued = await send('/reset/request', {email}).expect(202);
  expect(issued.body).toEqual(unknown.body);
  await vi.waitFor(() => expect(mail).toHaveBeenCalledTimes(1));
  const sent = index => JSON.parse(mail.mock.calls[index][1].body);
  const link = index => sent(index).text.split('#')[1].split('\n')[0];
  expect(sent(0).to).toEqual([email]);
  expect(sent(0).text.includes(password)).toBe(false);
  expect(sent(0).text.includes('https://preview.example.invalid/reset-password#')).toBe(true);
  expect(db.prepare('SELECT digest FROM password_resets').get().digest === link(0)).toBe(false);
  const next = randomUUID();
  const change = (token, overrides = {}) => send('/reset/confirm', { token, password:next, confirmation:next, ...overrides });
  await change(randomBytes(32).toString('hex')).expect(400);
  await change(link(0), {password:'short',confirmation:'short'}).expect(400);
  await change(link(0), {confirmation:randomUUID()}).expect(400);
  db.prepare('UPDATE password_resets SET expires=?').run(Date.now()-1);
  await change(link(0)).expect(400);
  await send('/reset/request', {email}).expect(202);
  await vi.waitFor(() => expect(mail).toHaveBeenCalledTimes(2));
  await change(link(1)).expect(200);
  await change(link(1)).expect(400);
  expect((await agent.get('/customer/session')).body.user).toBeNull();
  expect((await other.get('/customer/session')).body.user).toBeNull();
  await send('/customer/login', {email,password}).expect(401);
  await send('/customer/login', {email,password:next}).expect(200);
  expect((await agent.get('/customer/session')).body.user.email).toBe(email);
  await send('/reset/request', {email}).expect(202);
  await send('/reset/request', {email}).expect(429);
}, 20000);
