import {rootCertificates} from 'node:tls';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { Server } from 'node:http';
import { env } from '../src/config/env.js';
import request from 'supertest';
import app from '../src/app.js';

describe('Phase 0 Backend Health & Security Foundation', () => {
  it('GET /api/v1/health returns structured status and database state', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.service).toBe('mrcas-bazaar-api');
    expect(res.body.paymentMode).toBe('cod');
    expect(res.body.database).toBeDefined();
    expect(['not_configured', 'connected']).toContain(res.body.database.status);
    // Helmet security header verification
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('Unknown routes return standardized 404 JSON', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
  });
});

describe('Production startup guard', () => {
  const flags = {
    MARKET_POSTGRES:'true', ALLOW_DEMO_MODE:'false', DISABLE_PURCHASES:'true',
    DISABLE_SUBMISSIONS:'true',
    RESET_TEST_ENABLED:'false', PRIVATE_PHOTOS_ENABLED:'false',
  };
  const origin = 'https://shop.example.invalid';
  const config = {
    ...flags, NODE_ENV:'production', PORT:'5000', CORS_ORIGIN:origin,
    SUPABASE_URL:'https://catalogue.example.invalid',
    SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(24), SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(24),
    COD_CHECKOUT_ENABLED:'false', MARKET_CA_PEM:rootCertificates[0],
    MARKET_DATABASE_URL:'malformed-fixture-private',
  };

  it('validates the shared session pooler before connecting and never prints credentials',()=>{
    const entry=fileURLToPath(new URL('../src/config/env.js',import.meta.url));
    const ref='abcdefghijklmnopqrst';
    const user='shop_runtime.'+ref;
    const run=(login=user,port=5432,name='postgres',password='fixture-private%40',ca=rootCertificates[0])=>{
      const url='postgresql://'+login+':'+password+'@aws-0-ap-south-1.pooler.supabase.com:'+port+'/'+name;
      const result=spawnSync(process.execPath,[entry],{encoding:'utf8',timeout:5000,env:{
        ...config,MARKET_CA_PEM:ca,SUPABASE_URL:'https://'+ref+'.supabase.co',MARKET_DATABASE_URL:url,
      }});
      expect(result.stdout+result.stderr).not.toContain('fixture-private');
      return result.status;
    };
    expect(run()).toBe(0);
    expect(run(user,5432,'postgres','fixture','invalid')).toBe(1);
    for(const args of [[user,6543],[user,5432,'other'],['shop_runtime'],['postgres.'+ref],
      ['%70ostgres.'+ref],['shop_runtime.'+'x'.repeat(20)],[user,5432,'postgres','fixture-private%ZZ']]){
      expect(run(...args)).toBe(1);
    }
  },30000);

  it('rejects unsafe production inputs without printing values or listening', () => {
    const main = fileURLToPath(new URL('../src/server.js', import.meta.url));
    const cases = Object.entries(flags).map(([key,value]) =>
      [{[key]:value === 'true' ? 'false' : 'true'}, key]);
    cases.push([{COD_CHECKOUT_ENABLED:'true'},'COD'],[{ALLOW_COD_CANCELLATION:'true'},'COD'],
      [{MARKET_DATABASE_URL:'postgresql://%70ostgres:fixture-private@db.invalid/postgres'},'runtime login'],
      [{MARKET_DATABASE_URL:'postgresql://api:%ZZfixture-private@db.invalid/postgres'},'credential encoding'],
      [{PAYMENT_MODE:'gateway'},'COD'],[{SUPABASE_SECRET_KEY:''},'Supabase'],[{},'MARKET_DATABASE_URL'], [{MARKET_DATABASE_URL:''},'MARKET_DATABASE_URL'],
      [{MARKET_POSTGRES:''},'MARKET_POSTGRES'], [{PORT:''},'PORT'],
      [{PORT:'65536'},'PORT'], [{CORS_ORIGIN:'*'},'origin'], [{CORS_ORIGIN:'http://localhost'},'origin'],
      [{SUPABASE_URL:'fixture-private'},'Supabase']);
    for (const [override, field] of cases) {
      // Explicit environment only. No local files or inherited provider secrets.
      const result = spawnSync(process.execPath, [main], {
        env:{...config,...override}, encoding:'utf8', timeout:5000,
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(field);
      expect(result.stderr + result.stdout).not.toMatch(/fixture-private|listening/);
    }
  }, 60000);

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.doUnmock('../src/config/env.js');
    vi.doUnmock('../src/config/supabase.js');
    vi.doUnmock('../src/store/postgres.js');
    vi.resetModules();
  });

  // Only transport is simulated. Use the actual Express, startup and probe code.
  async function fixture() {
    vi.resetModules();
    const client = Object.assign(new EventEmitter(), {
      query:vi.fn().mockResolvedValue({rows:[{restricted:true}]}), release:vi.fn(),
    });
    const pool = {connect:vi.fn().mockResolvedValue(client), end:vi.fn().mockResolvedValue()};
    const catalogue = {
      select:vi.fn().mockReturnThis(), limit:vi.fn().mockReturnThis(),
      abortSignal:vi.fn().mockResolvedValue({data:[]}),
    };
    vi.doMock('../src/config/env.js', () => ({env:{
      ...env, ...config, PORT:0, isProduction:true, isSupabaseConfigured:true,
      dataMode:'supabase', authMode:'supabase', allowDemo:false, corsOrigins:[origin],
      purchasesDisabled:true, submissionsDisabled:true,
    }}));
    vi.doMock('../src/store/postgres.js', async importOriginal => ({...await importOriginal(),pool}));
    vi.doMock('../src/config/supabase.js', () => ({
      supabaseAdmin:{from:()=>catalogue,storage:{from:vi.fn()}}, supabasePublic:{},
    }));
    const {startServer} = await import('../src/server.js');
    const {productionReady} = await import('../src/routes/health.routes.js');
    return {client,pool,catalogue,startServer,productionReady};
  }

  it('rejects elevated runtime credentials before touching application tables',async()=>{
    const {client,productionReady}=await fixture();
    client.query.mockResolvedValueOnce({rows:[{restricted:false}]});
    expect(await productionReady()).toBe(false);
    expect(client.query).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('drains the pool without listening on a failed private schema probe', async () => {
    const {client,pool,startServer} = await fixture();
    client.query.mockRejectedValueOnce(Error('fixture-private'));
    const listen = vi.spyOn(Server.prototype,'listen');
    await expect(startServer()).rejects.toThrow('Database readiness failed');
    expect(listen).not.toHaveBeenCalled();
    expect(client.release).toHaveBeenCalledOnce();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it('requires catalogue readiness even with a healthy PostgreSQL connection', async () => {
    const {catalogue,pool,startServer} = await fixture();
    catalogue.abortSignal.mockResolvedValueOnce({error:Error('fixture-private')});
    const listen = vi.spyOn(Server.prototype,'listen');
    await expect(startServer()).rejects.toThrow('Database readiness failed');
    expect(listen).not.toHaveBeenCalled();
    expect(pool.end).toHaveBeenCalledOnce();
  });

  it('shares concurrent probes and discards a stalled connection on deadline', async () => {
    const {client,pool,productionReady} = await fixture();
    vi.useFakeTimers();
    client.query.mockReturnValueOnce(new Promise(()=>{}));
    const pending = productionReady();
    expect(productionReady()).toBe(pending);
    await vi.advanceTimersByTimeAsync(3500);
    expect(await pending).toBe(false);
    expect(pool.connect).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(true);
    expect(await productionReady()).toBe(true);
  });

  it('serves sanitized readiness, enforces origin and proxy boundaries and drains once', async () => {
    const {catalogue,pool,startServer} = await fixture();
    const {server,shutdown} = await startServer();
    try {
      expect(server.address().address).toBe('0.0.0.0');
      const api = request('http://127.0.0.1:' + server.address().port);
      const path = '/api/v1/health';
      const ok = await api.get(path).set('Origin',origin)
        .set('X-Forwarded-For','192.0.2.1, 192.0.2.2').expect(200);
      expect(ok.body).toEqual({success:true,service:'mrcas-bazaar-api'});
      expect(ok.headers['access-control-allow-origin']).toBe(origin);
      expect(ok.headers['access-control-allow-credentials']).toBe('true');
      expect(ok.headers['cache-control']).toContain('no-store');
      expect(ok.headers['ratelimit-limit']).toBe('300');
      catalogue.abortSignal.mockResolvedValueOnce({error:Error('fixture-private')});
      const down = await api.get(path).set('X-Forwarded-For','192.0.2.3, 192.0.2.2').expect(503);
      expect(down.body).toEqual({success:false,service:'mrcas-bazaar-api'});
      expect(Number(down.headers['ratelimit-remaining'])).toBe(Number(ok.headers['ratelimit-remaining'])-1);
      const denied = await api.options(path).set('Origin','https://denied.example.invalid').expect(403);
      expect(denied.headers['access-control-allow-origin']).toBeUndefined();
      await api.post('/api/v1/custom-requests').expect(503);
      await api.post('/api/v1/admin/auth/forgot-password').expect(400);
      await api.post('/api/v1/customer/login').send({}).expect(403);
      pool.query = vi.fn().mockResolvedValue({rowCount:0});
      const logout = await api.post('/api/v1/customer/logout').set('X-MRCAS','shop').send({}).expect(200);
      const cookie = logout.headers['set-cookie'][0];
      for (const flag of ['__Host-mrcas=', 'Secure', 'HttpOnly', 'Path=/', 'SameSite=Lax']) {
        expect(cookie).toContain(flag);
      }
      expect(cookie).not.toMatch(/Domain=/i);
      const miss = await api.get('/account?key=fixture-private').expect(404);
      expect(miss.text).not.toContain('fixture-private');
    } finally {
      await Promise.all([shutdown(),shutdown()]);
    }
    expect(server.listening).toBe(false);
    expect(pool.end).toHaveBeenCalledOnce();
  });
});
