import {googleReadiness} from '../src/store/googleReadiness.js';
import {env} from '../src/config/env.js';
import {vi,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
import router from '../src/routes/customer.routes.js';
import {authenticateAdmin} from '../src/middleware/authenticate.js';

const fixture=vi.hoisted(()=>({}));
vi.mock('../src/store/postgres.js',()=>({
  pool:{query:(...args)=>fixture.db.query(...args)},
  transaction:fn=>fixture.db.transaction(fn)
}));
const originalApp=express().use(express.json()).get('/admin',authenticateAdmin,(_,res)=>res.sendStatus(200)).use(router);
let app=originalApp;
const post=(path,data={},cookie='')=>request(app).post('/'+path).set('Origin','https://mrcasbazaar.com')
  .set('X-MRCAS','shop').set('Cookie',cookie).send(data);
const cookie=r=>r.headers['set-cookie'].at(-1).split(';')[0];
const sql=name=>readFileSync(new URL('../sql/'+name+'.sql',import.meta.url),'utf8');

it.each(['release','hosted'])('preserves shopper data, rotates sessions and consumes recovery once (%s)',async variant=>{
  // Each independent deployment fixture owns its real rate limit counters.
  vi.resetModules();
  app=express().use(express.json()).get('/admin',authenticateAdmin,(_,res)=>res.sendStatus(200))
    .use((await import('../src/routes/customer.routes.js')).default);
  const db=fixture.db=new PGlite();
  try{
    await db.exec(sql('base')+sql('reset')+'CREATE ROLE bazaar_runtime; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    const grants=readFileSync(new URL('../../deployment/phase6/preview-grants.sql',import.meta.url),'utf8');
    await db.exec(grants.split('GRANT USAGE ON SCHEMA public')[0]);
    await db.exec(sql('cod_orders'));
    const preflight=async()=>{
      const checks=await db.exec(sql('customer-google-check'));
      expect(Object.values(checks.find(r=>r.rows.length).rows[0]).every(v=>v===true)).toBe(true);
    };
    await preflight();
    await db.exec(sql('customer-google').replace('COMMIT;','ROLLBACK;'));
    expect((await db.query("SELECT to_regclass('bazaar.google_identities') AS t")).rows[0].t).toBeNull();
    await preflight();
    if(variant==='release')await db.exec(sql('customer-google'));
    else {
      const security=name=>sql('google-security/'+name);
      await db.exec(sql('customer-google').replace(/^CREATE POLICY google_(read|link) .*$/gm,''));
      await db.exec('CREATE ROLE bazaar_api_stage LOGIN; GRANT bazaar_runtime TO bazaar_api_stage WITH SET FALSE, INHERIT TRUE;');
      const check=async name=>(await db.exec(security(name))).find(x=>x.rows.length).rows;
      const before=await check('01-diagnose');
      expect(before.filter(row=>row.finding==='MISSING').map(row=>row.item)).toEqual(['google_identities / a','google_identities / r']);
      expect(before.filter(row=>row.finding==='RLS DISABLED'&&row.item.endsWith('/ bazaar_api_stage'))).toHaveLength(7);
      await db.exec('SET ROLE bazaar_api_stage;');
      await expect(db.query("INSERT INTO bazaar.google_identities VALUES('missing','missing')")).rejects.toMatchObject({code:'42501'});
      await db.exec('RESET ROLE;');
      const rehearsal=security('02-rehearse');
      const apply=security('03-reconcile');
      expect(rehearsal.trimEnd().endsWith('ROLLBACK;')).toBe(true);
      expect(rehearsal.slice(rehearsal.indexOf('BEGIN;')).replace('ROLLBACK;','COMMIT;')).toEqual(apply.slice(apply.indexOf('BEGIN;')));
      await db.exec(rehearsal);
      expect(await check('01-diagnose')).toEqual(before);
      await db.exec(apply);
      const report=await check('04-postcheck');
      const blocks=report.slice(1).filter(x=>x.status==='BLOCK').map(x=>x.label);
      expect(blocks).toEqual([]);
      await db.exec('SET ROLE bazaar_api_stage;');
      expect((await db.query(googleReadiness)).rows[0].ready).toBe(true);
      for(const statement of [
        'UPDATE bazaar.shoppers SET password_hash=password_hash',
        'DELETE FROM bazaar.password_resets WHERE false',
        'UPDATE bazaar.google_proofs SET expires=now()',
        'DELETE FROM bazaar.google_identities WHERE false',
        'INSERT INTO bazaar.appointments DEFAULT VALUES',
        'INSERT INTO bazaar.cod_orders DEFAULT VALUES'
      ])await expect(db.query(statement)).rejects.toMatchObject({code:'42501'});
      await db.exec('RESET ROLE;');
      for(const role of ['anon','authenticated','service_role']){
        await db.exec('SET ROLE '+role);
        await expect(db.query('SELECT * FROM bazaar.google_proofs')).rejects.toMatchObject({code:'42501'});
        await expect(db.query("SELECT bazaar.finish_google_reset('x','x','x')")).rejects.toMatchObject({code:'42501'});
        await db.exec('RESET ROLE;');
      }
    }
    const login=variant==='release'?'bazaar_runtime':'bazaar_api_stage';
    await db.exec('SET ROLE '+login);
    if(variant==='hosted'){
      const {roleDiagnostics}=await import('../src/scripts/checkRestrictedRuntime.mjs');
      expect(await roleDiagnostics(db)).toEqual({tables:7,rls_active:7,order_insert:false,booking_insert:false,booking_update:false});
    }
    expect((await db.query(googleReadiness)).rows[0].ready).toBe(true);
    await expect(db.query('UPDATE bazaar.google_identities SET subject=subject')).rejects.toMatchObject({code:'42501'});
    await expect(db.query('UPDATE bazaar.shoppers SET salt=salt')).rejects.toMatchObject({code:'42501'});
    await expect(db.query('SELECT * FROM bazaar.password_resets')).rejects.toMatchObject({code:'42501'});
    vi.resetModules();
    const worker=express().use(express.json()).use((await import('../src/routes/customer.routes.js')).default);
    vi.stubEnv('CUSTOMER_GOOGLE_ENABLED','true').stubEnv('GOOGLE_CLIENT_ID','fixture').stubEnv('GOOGLE_CLIENT_SECRET','test');
    let sub='one';
    const provider=vi.fn(async url=>Response.json(url.endsWith('/token')?
      {access_token:'fixture',token_type:'Bearer'}:{sub,email_verified:true,email:'same@example.org',name:'Test'}));
    vi.stubGlobal('fetch',provider);
    async function oauth(mode,session='',password,invalid=false){
      const start=await post('google/start',{mode,password},session).expect(200);
      const params=new URL(start.body.url).searchParams;
      expect(params.get('code_challenge_method')).toBe('S256');
      expect(start.headers['set-cookie'][0]).toMatch(/HttpOnly; Secure; SameSite=Lax/);
      const callback=()=>request(worker).get('/google/callback').query({state:invalid?'wrong':params.get('state'),code:'code'})
        .set('Cookie',[session,cookie(start)].filter(Boolean).join('; ')).expect(303);
      const result=await callback();
      expect((await callback()).headers.location).toContain('failed');
      return result;
    }
    await oauth('login','',undefined,true);
    expect(provider).not.toHaveBeenCalled();
    const first=cookie(await oauth('login'));
    const session=c=>request(app).get('/session').set('Cookie',c).then(r=>r.body);
    const google=(await session(first)).user;
    expect(google.name).toBe('Test');
    expect(google.email).toBeUndefined();
    await request(app).get('/admin').set('Authorization','Bearer '+first.split('=')[1]).expect(401);
    await post('logout',{},first).expect(200);
    expect((await session(first)).user).toBeNull();
    expect((await session(cookie(await oauth('login')))).user.id).toBe(google.id);
    const phone='9001234567',password='Long password for test';
    const registered=await post('register',{fullName:'Existing',phone,password,confirmPassword:password,consent:true}).expect(200);
    const original=cookie(registered),id=registered.body.user.id;
    await db.query("INSERT INTO bazaar.wishes VALUES($1,'saved')",[id]);
    await db.query("INSERT INTO bazaar.cart_lines VALUES($1,'line','item',1,'{}')",[id]);
    await db.exec('RESET ROLE;');
    await db.exec(sql('reviews-rollback').split('CREATE VIEW bazaar.eligible_reviews')[0]+'COMMIT;');
    await db.query("INSERT INTO bazaar.inventory(product,stock,price_paise,name) VALUES('saved',1,100,'Saved')");
    await db.query("INSERT INTO bazaar.product_reviews(shopper,product,rating,body) VALUES($1,'saved',5,'Original')",[id]);
    await db.query("INSERT INTO bazaar.cod_orders(id,shopper,request_id,request_hash,delivery,items,shipping_paise,total_paise) VALUES(gen_random_uuid(),$1,gen_random_uuid(),'test','{}','[{}]',0,100)",[id]);
    await db.query("INSERT INTO bazaar.styling VALUES('s',$1)",[{id:'s',isActive:true}]);
    await db.query("INSERT INTO bazaar.appointments VALUES('a',$1,'s',$2)",[id,{
      id:'a',serviceId:'s',status:'Completed',eventDate:'2026-01-01',timeSlot:'15:00',whatsappNumber:phone
    }]);
    await db.exec('SET ROLE '+login);
    await post('google/start',{mode:'link',password:'wrong'},original).expect(400);
    expect((await oauth('link',original,password)).headers.location).toContain('failed');
    sub='two';
    expect((await oauth('recover')).headers.location).toContain('forgot-password');
    const linked=cookie(await oauth('link',original,password));
    expect((await session(original)).user).toBeNull();
    expect(await session(linked)).toMatchObject({user:{id,googleLinked:true},cart:[{productId:'item'}],wishlist:['saved']});
    const returning=cookie(await oauth('login'));
    expect((await session(returning)).user.id).toBe(id);
    const history=c=>request(app).get('/history').set('Cookie',c).expect(200).then(r=>r.body);
    expect(await history(returning)).toMatchObject({orders:[{total:1}],bookings:[{id:'a'}]});
    sub='one';
    expect(await history(cookie(await oauth('login')))).toMatchObject({orders:[],bookings:[]});
    sub='two';
    const ticket=cookie(await oauth('recover'));
    const next='A different password',body={password:next,confirmation:next};
    await post('google/reset',body,ticket).expect(200);
    await post('google/reset',body,ticket).expect(400);
    expect((await session(linked)).user).toBeNull();
    await post('login',{phone,password}).expect(401);
    await post('login',{phone,password:next}).expect(200);
    for(const path of ['otp/request','otp/verify','otp/complete','recovery/otp'])await post(path).expect(503);
    const expiring=await post('google/start',{mode:'login'}).expect(200);
    await db.exec("RESET ROLE; UPDATE bazaar.google_proofs SET expires=now()-interval '1 minute'; SET ROLE bazaar_runtime;");
    const calls=provider.mock.calls.length;
    await request(worker).get('/google/callback').set('Cookie',cookie(expiring))
      .query({state:new URL(expiring.body.url).searchParams.get('state'),code:'expired'}).expect(303);
    expect(provider.mock.calls.length).toBe(calls);
    await db.exec('RESET ROLE;');
    expect((await db.query('SELECT shopper,body FROM bazaar.product_reviews')).rows).toEqual([{shopper:id,body:'Original'}]);
    expect((await db.query('SELECT COUNT(*)::int AS n FROM bazaar.google_proofs WHERE expires>now()')).rows[0].n).toBe(0);
  }finally{app=originalApp;vi.unstubAllGlobals();vi.unstubAllEnvs();await db.close()}
},60000);

it('requires explicit shop approval while keeping all other submissions locked',async()=>{
  const previous={...env};
  try{
    Object.assign(env,{isProduction:true,isSupabaseConfigured:true,corsOrigins:['https://mrcasbazaar.com']});
    vi.stubEnv('DISABLE_SUBMISSIONS','true').stubEnv('BAZAAR_SITE','client').stubEnv('CUSTOMER_REGISTRATION_APPROVED','false');
    await post('register').expect(503);
    vi.stubEnv('CUSTOMER_REGISTRATION_APPROVED','true');
    await post('register',{phone:'123'}).expect(400);
    vi.stubEnv('BAZAAR_SITE','admin');
    await post('register').expect(503);
  }finally{Object.assign(env,previous);vi.unstubAllEnvs()}
});
