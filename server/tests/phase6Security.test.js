import { it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { seedDemoFixture } from './demoFixture.js';
import { escapeCsv } from '../src/routes/admin.routes.js';
import { provisionSuperAdmin } from '../src/scripts/provisionSuperAdmin.js';
import { signDemoToken, verifyDemoToken } from '../src/utils/demoToken.js';

import {randomUUID} from 'node:crypto';
import {createInitialDemoState,hashPassword} from '../src/store/demoStore.js';
const demoPassword=randomUUID();
const fixture=createInitialDemoState();
for(const user of fixture.adminUsers)user.passwordHash=hashPassword(demoPassword);
seedDemoFixture(JSON.stringify(fixture));
const root = '/api/v1/admin/';
it.each(['super_admin','cdft_admin','viscom_admin','marketing_admin','accounts_admin'])('%s logout', async role => {
  const { body } = await request(app).get(root+'auth/demo-accounts').expect(200);
  expect(JSON.stringify(body)).not.toMatch(/password/i);
  const { email } = body.accounts.find(a => a.role === role);
  const login = await request(app).post(root+'auth/login').send({ email, password: demoPassword }).expect(200);
  const headers = { Authorization: 'Bearer '+login.body.token };
  const me = () => request(app).get(root+'auth/me').set(headers);
  expect((await me().expect(200)).body.admin.role).toBe(role);
  await request(app).get(root+'orders/export/csv').set(headers)
    .expect(['super_admin','accounts_admin'].includes(role) ? 200 : 403);
  await request(app).post(root+'auth/logout').set(headers).expect(200);
  await me().expect(401);
  await request(app).get(root+'orders/export/csv').set(headers).expect(401);
});
it('rejects expired and malformed sessions', () => {
  expect(verifyDemoToken(signDemoToken({id:'test'},-1))).toBeNull();
  expect(verifyDemoToken(signDemoToken({id:'test'})+'.extra')).toBeNull();
});
it('quotes customer and order data safely', () => {
  for (const op of '=+-@\uff1d\uff0b\uff0d\uff20') {
    expect(escapeCsv(' \t\x00\u200b'+op+'1')).toMatch(/^"'/);
    expect(escapeCsv(op+'1')).toMatch(/^"'/);
  }
  expect(escapeCsv('A, "B"\r\nC')).toBe('"A, ""B""  C"');
  expect(escapeCsv('ORD-001')).toBe('"ORD-001"');
  expect(escapeCsv(123.45)).toBe('"123.45"');
});
it.each(['existing','insert','throw','cleanup','reject','success'])('provision %s', async mode => {
  const failure = { error: new Error('fixture') };
  const createUser = async () => ({data:{user:{id:'new'}}, error:mode==='existing'});
  const deleteUser = vi.fn(async () => {
    if (mode==='reject') throw failure;
    return mode==='cleanup' ? failure : {error:null};
  });
  const insert = vi.fn(async () => {
    if (mode==='throw') throw failure;
    return mode==='success' ? {error:null} : failure;
  });
  const run = provisionSuperAdmin({auth:{admin:{createUser,deleteUser}},from:()=>({insert})},
    'Fixture','test@example.invalid','synthetic');
  if (mode==='success') await run;
  else await expect(run).rejects.toThrow(mode==='existing' ? /creation failed/ :
    ['cleanup','reject'].includes(mode) ? /unconfirmed/ : /user removed/);
  if (['existing','success'].includes(mode)) expect(deleteUser).not.toHaveBeenCalled();
  else expect(deleteUser).toHaveBeenCalledExactlyOnceWith('new');
});
