import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import express from 'express';

it('consumes a reset link and removes sessions in isolated PostgreSQL', async () => {
  const db = new PGlite();
  try {
    for (const name of ['base','reset']) {
      await db.exec(readFileSync(new URL('../sql/' + name + '.sql', import.meta.url), 'utf8'));
    }
    const address = 'synthetic@example.invalid';
    const id = randomUUID();
    await db.query('INSERT INTO bazaar.shoppers VALUES ($1,$2,$3,$4)',[id,address,randomUUID(),randomUUID()]);
    await db.query('INSERT INTO bazaar.sessions VALUES ($1,$2,$3)',[randomUUID(),id,Date.now()+60000]);
    const query = async (sql, params) => {
      const result = await db.query(sql, params);
      return { rows:result.rows, rowCount:result.rows.length || result.affectedRows };
    };
    vi.doMock('../src/store/postgres.js', async importOriginal => {
      const { transaction } = await importOriginal();
      const pool = {query,connect:async () => ({query,release:()=>{}})};
      return {pool,transaction:fn => transaction(fn,pool)};
    });
    vi.stubEnv('RESET_TEST_ENABLED','true');
    vi.stubEnv('RESET_ORIGIN','https://preview.example.invalid');
    vi.stubEnv('RESET_FROM','sender@example.invalid');
    vi.stubEnv('RESET_TEST_TO',address);
    vi.stubEnv('RESEND_API_KEY',randomUUID());
    let token;
    vi.stubGlobal('fetch',async (_,options) => {
      token = JSON.parse(options.body).text.split('#')[1].split('\n')[0];
      return {ok:true,json:async()=>({id:randomUUID()})};
    });
    const app = express();
    app.use(express.json());
    app.use('/reset',(await import('../src/routes/reset.js')).default);
    const send = (path, body) => request(app).post('/reset/'+path).set('X-MRCAS','shop').send(body);
    await send('request',{email:address}).expect(202);
    await vi.waitFor(() => expect(Boolean(token)).toBe(true), {timeout:5000});
    const password = randomUUID();
    const body = {password, confirmation:password, token};
    await send('confirm',body).expect(200);
    await send('confirm',body).expect(400);
    for (const table of ['sessions','password_resets']) {
      expect((await db.query('SELECT 1 FROM bazaar.'+table)).rows).toHaveLength(0);
    }
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.doUnmock('../src/store/postgres.js');
    await db.close();
  }
}, 45000);
