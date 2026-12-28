/**
 * Stage P1 payment rehearsal, based on 8b9708b.
 * From server run npm test -- payments.test.js. No .env or merchant keys required.
 * The fixture supplies order creation and payment lookup only inside Vitest.
 * Express checks the shopper session. The store locks cart and inventory rows,
 * prices in paise and settles from verified provider evidence or a signed raw event.
 *
 * Finding | Change and evidence
 * Test mode could run in production | server/src/store/razorpay.js now requires
 * explicit development mode. Invalid settings fail closed before provider access.
 * Missing SKU could lose a release | the same store rolls back incomplete returns
 * and isolates each expiry with a savepoint. A missing SKU needs manual repair.
 * Reopening pending orders risked a second attempt | client/src/pages/customer/TestCheckout.jsx
 * locks submissions and checks the owner-scoped status from server/src/routes/payments.js.
 * Stale admin rows survived denial | admin/src/pages/OrdersPage.jsx clears prior results.
 * Verification | server/tests/payments.test.js covers simulated capture, failure,
 * cancellation, expiry, timeouts, invalid evidence, replay, ownership and admin reads.
 * P1 local baseline: 91 server checks, 2 storefront checks, PostgreSQL stock race
 * and isolated Edge component checks passed. No Razorpay provider test was run.
 *
 * Coordination | D2 reviews inventory sync, SKU retention, order history payloads
 * and transaction constraints before shared StoreContext and account changes.
 * Sandbox only | NODE_ENV=development, RAZORPAY_TEST_ENABLED, RAZORPAY_KEY_ID,
 * RAZORPAY_KEY_SECRET, separate RAZORPAY_WEBHOOK_SECRET, VITE_RAZORPAY_TEST,
 * isolated PostgreSQL and an approved test webhook destination are required.
 * Live use stays blocked pending merchant onboarding, approved production code,
 * stock reconciliation, verified callbacks, refund handling and release approval.
 */
import {it,expect,vi} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID,createHmac,createHash} from 'node:crypto';
import request from 'supertest';
import express from 'express';
import {gateway,reserve,webhook,cancel,expireOrders,confirm} from '../src/store/razorpay.js';

it('rejects live mode and incomplete test settings',()=>{
  expect(gateway({RAZORPAY_TEST_ENABLED:'true',RAZORPAY_KEY_ID:'rzp_live_'})).toBeNull();
  expect(gateway({})).toBeNull();
});

// Local simulator: npm test -- payments.test.js from server. This module is
// never imported by the API. No merchant account, provider SDK or network.
function simulation(){
  const sign=(key,data)=>createHmac('sha256',key).update(data).digest('hex');
  const api={
    key:'LOCAL_SIMULATION_ONLY',secret:randomUUID(),webhook:randomUUID(),
    create:vi.fn(async body=>({...body,id:'order_sim'+api.create.mock.calls.length,status:'created'})),
    payment:vi.fn()
  };
  function attempt(order,status){
    const entity={id:'pay_sim'+order.providerOrder.slice(6),order_id:order.providerOrder,
      amount:order.amount,currency:'INR',status,captured:status==='captured'};
    api.payment.mockResolvedValue(entity);
    return {entity,evidence:{razorpay_order_id:entity.order_id,razorpay_payment_id:entity.id,
      razorpay_signature:sign(api.secret,entity.order_id+'|'+entity.id)}};
  }
  return {api,attempt,signature:raw=>sign(api.webhook,raw)};
}

it('fails closed outside explicit development and rejects shared signing secrets',()=>{
  const settings={RAZORPAY_TEST_ENABLED:'true',RAZORPAY_KEY_ID:'rzp_test_'+randomUUID().replaceAll('-',''),
    RAZORPAY_KEY_SECRET:randomUUID(),RAZORPAY_WEBHOOK_SECRET:randomUUID()};
  for(const NODE_ENV of [undefined,'production','test','staging']){
    expect(gateway({...settings,NODE_ENV})).toBeNull();
  }
  expect(gateway({...settings,NODE_ENV:'development',RAZORPAY_WEBHOOK_SECRET:settings.RAZORPAY_KEY_SECRET})).toBeNull();
  expect(gateway({...settings,NODE_ENV:'development',RAZORPAY_KEY_SECRET:' '})).toBeNull();
});

it('isolates checkout, verifies evidence, expires reservations and tolerates retries',async()=>{
  const db=new PGlite();
  const query=db.query.bind(db);
  const pool={query,connect:async()=>({query,release(){}})};
  try{
    for(const name of ['base','payments'])await db.exec(readFileSync(new URL('../sql/'+name+'.sql',import.meta.url),'utf8'));
    await db.exec(`
      INSERT INTO bazaar.shoppers VALUES ('a','a@example.invalid','x','x'),('b','b@example.invalid','x','x');
      INSERT INTO bazaar.inventory(product,stock,price_paise,name,active) VALUES ('sku',3,12000,'Sample',true);
      INSERT INTO bazaar.cart_lines VALUES ('a','line','sku',2,'{}'),('b','line','sku',2,'{}');
    `);
    const stock=async()=>(await query("SELECT stock FROM bazaar.inventory WHERE product='sku'")).rows[0].stock;
    let sequence=0;
    const api={secret:randomUUID(),webhook:randomUUID(),
      create:vi.fn(async body=>({...body,id:'order_'+(++sequence),status:'created'}))};
    const input=()=>({requestId:randomUUID(),lines:[{id:'line',qty:2}],expectedAmount:24000});
    const sign=(key,data)=>createHmac('sha256',key).update(data).digest('hex');
    const payment=(order,status)=>({id:'pay_'+sequence,order_id:order.providerOrder,status,captured:status==='captured',amount:24000,currency:'INR'});
    const event=entity=>{
      const raw=Buffer.from(JSON.stringify({event:'payment.'+entity.status,payload:{payment:{entity}}}));
      return webhook(pool,api,raw,sign(api.webhook,raw));
    };
    await query("UPDATE bazaar.cart_lines SET options=$1",[{selectedSize:'M',selectedColour:'Red'}]);
    await expect(reserve(pool,api,'a',input())).rejects.toThrow('option');
    expect(await stock()).toBe(3);
    await query("UPDATE bazaar.inventory SET sizes=ARRAY['M'], colours=ARRAY['Red']");
    const original=input();
    await expect(reserve(pool,api,'a',{...original,expectedAmount:100})).rejects.toThrow('Price');
    await expect(reserve(pool,api,'a',{...original,lines:[{id:'line',qty:1}]})).rejects.toThrow('Cart');
    expect(await stock()).toBe(3);
    const first=await reserve(pool,api,'a',original);
    expect(await reserve(pool,api,'a',original)).toEqual({...first,reused:true});
    expect(await reserve(pool,api,'a',input())).toEqual({...first,reused:true});
    expect(api.create).toHaveBeenCalledTimes(1);
    await expect(reserve(pool,api,'b',input())).rejects.toThrow('stock');
    await expect(cancel(pool,'b',first.id)).rejects.toThrow('unavailable');
    expect(await stock()).toBe(1);
    // A removed SKU must not silently mark the inventory release complete.
    await query("UPDATE bazaar.inventory SET product='retired' WHERE product='sku'");
    await expect(cancel(pool,'a',first.id)).rejects.toThrow('reconciliation');
    expect((await query('SELECT status FROM bazaar.payment_orders WHERE id=$1',[first.id])).rows[0].status).toBe('pending');
    await query("UPDATE bazaar.inventory SET product='sku' WHERE product='retired'");
    expect(await cancel(pool,'a',first.id)).toEqual({status:'cancelled'});
    expect(await event(payment(first,'captured'))).toEqual({status:'review'});
    expect(await stock()).toBe(3);
    const second=await reserve(pool,api,'a',input());
    expect(await event(payment(second,'failed'))).toEqual({status:'failed'});
    expect(await event(payment(second,'failed'))).toEqual({status:'failed'});
    expect(await stock()).toBe(3);
    await reserve(pool,api,'a',input());
    // One irreconcilable multi-line reservation must not block a valid expiry.
    const broken=randomUUID();
    await query(`INSERT INTO bazaar.payment_orders
      (id,shopper,request_id,amount,items,provider_order)
      VALUES ($1,'b',$2,24000,$3,'order_simMissing')`,
      [broken,randomUUID(),JSON.stringify([{product:'sku',qty:1},{product:'missing',qty:1}])]);
    await db.exec("UPDATE bazaar.payment_orders SET expires_at=now()-interval '1 minute' WHERE status='pending'");
    expect(await expireOrders(pool)).toBe(1);
    expect((await query('SELECT status FROM bazaar.payment_orders WHERE id=$1',[broken])).rows[0].status).toBe('pending');
    await query('DELETE FROM bazaar.payment_orders WHERE id=$1',[broken]);
    expect(await expireOrders(pool)).toBe(0);
    expect(await stock()).toBe(3);
    const last=await reserve(pool,api,'a',input());
    const paid=payment(last,'captured');
    api.payment=async()=>paid;
    const evidence={razorpay_payment_id:paid.id,razorpay_order_id:paid.order_id,razorpay_signature:sign(api.secret,paid.order_id+'|'+paid.id)};
    await expect(confirm(pool,api,'b',last.id,evidence)).rejects.toThrow('unavailable');
    await expect(confirm(pool,api,'a',last.id,{...evidence,razorpay_signature:'0'.repeat(64)})).rejects.toThrow('signature');
    await expect(webhook(pool,api,Buffer.from('{}'),'0'.repeat(64))).rejects.toThrow('signature');
    await expect(event({...paid,amount:100})).rejects.toThrow('verified');
    await expect(event({...paid,currency:'USD'})).rejects.toThrow('verified');
    expect(await confirm(pool,api,'a',last.id,evidence)).toEqual({status:'paid'});
    expect(await event(paid)).toEqual({status:'paid'});
    expect(await event(paid)).toEqual({status:'paid'});
    expect(await cancel(pool,'a',last.id)).toEqual({status:'paid'});
    expect(await stock()).toBe(1);
    expect((await query('SELECT shopper FROM bazaar.cart_lines')).rows).toEqual([{shopper:'b'}]);
  }finally{await db.close();}
},30000);

it('simulates HTTP checkout, timeouts, replay and private history without provider traffic',async()=>{
  const db=new PGlite();
  const query=db.query.bind(db);
  const pool={query,connect:async()=>({query,release(){}})};
  const {api,attempt,signature}=simulation();
  const network=vi.fn(()=>{throw Error('Provider traffic forbidden');});
  vi.stubGlobal('fetch',network);
  vi.stubEnv('DISABLE_PURCHASES','false');
  vi.doMock('../src/store/postgres.js',async original=>({...await original(),pool}));
  vi.doMock('../src/store/razorpay.js',async original=>({...await original(),gateway:()=>api}));
  try{
    for(const name of ['base','payments'])await db.exec(readFileSync(new URL('../sql/'+name+'.sql',import.meta.url),'utf8'));
    const cookies={};
    for(const owner of ['a','b']){
      const session=randomUUID();
      cookies[owner]='mrcas_local='+session;
      await query('INSERT INTO bazaar.shoppers VALUES ($1,$2,$3,$4)',[owner,owner+'@example.invalid','x','x']);
      await query('INSERT INTO bazaar.sessions VALUES ($1,$2,$3)',[
        createHash('sha256').update(session).digest('hex'),owner,Date.now()+60000]);
      await query("INSERT INTO bazaar.cart_lines VALUES ($1,'line','item',2,'{}')",[owner]);
    }
    await db.exec("INSERT INTO bazaar.inventory(product,stock,price_paise,name,active) VALUES ('item',2,12345,'Simulation',true)");
    const router=(await import('../src/routes/payments.js')).default;
    const app=express().use('/payments',router);
    const {seedDemoFixture}=await import('./demoFixture.js');
    const {getDemoStore}=await import('../src/store/demoStore.js');
    const {signDemoToken}=await import('../src/utils/demoToken.js');
    seedDemoFixture();
    const admin=role=>request(app).get('/payments/admin').set('Authorization',
      'Bearer '+signDemoToken(getDemoStore().adminUsers.find(user=>user.role===role)));
    await request(app).get('/payments/admin').expect(401);
    await admin('marketing_admin').expect(403);
    const post=(path,body,owner='a')=>request(app).post('/payments/'+path)
      .set('Cookie',cookies[owner]).set('X-MRCAS','shop').send(body);
    const history=async owner=>(await request(app).get('/payments/history')
      .set('Cookie',cookies[owner]).expect('Cache-Control',/no-store/).expect(200)).body.orders;
    const stock=async()=> (await query('SELECT stock FROM bazaar.inventory')).rows[0].stock;
    const order=()=>({requestId:randomUUID(),expectedAmount:24690,lines:[{id:'line',qty:2}]});
    const create=async body=>(await post('orders',body).expect(200)).body;
    const deliver=(entity,invalid=false)=>{
      const raw=JSON.stringify({event:'payment.'+entity.status,payload:{payment:{entity}}},null,2);
      return request(app).post('/payments/webhook').type('json')
        .set('X-Razorpay-Signature',invalid?'0'.repeat(64):signature(raw)).send(raw);
    };
    await request(app).post('/payments/webhook').type('json')
      .set('X-Razorpay-Signature',signature('{')).send('{').expect(400);
    await request(app).post('/payments/orders').set('X-MRCAS','shop').send(order()).expect(401);
    await request(app).post('/payments/orders').set('Cookie',cookies.a).send(order()).expect(403);
    vi.stubEnv('DISABLE_PURCHASES','true');
    await post('orders',order()).expect(503);
    vi.stubEnv('DISABLE_PURCHASES','false');
    await post('orders',{...order(),lines:[...order().lines,...order().lines]}).expect(400);
    await post('orders',{...order(),expectedAmount:100}).expect(409);
    expect(api.create).not.toHaveBeenCalled();
    const input=order();
    api.create.mockRejectedValueOnce(new Error('Simulated order timeout'));
    await post('orders',input).expect(503);
    expect(await stock()).toBe(2);
    expect(await history('a')).toEqual([]);
    const first=await create(input);
    expect(api.create).toHaveBeenLastCalledWith({amount:24690,currency:'INR',receipt:first.id});
    expect(await stock()).toBe(0);
    expect(await create(input)).toMatchObject({id:first.id,reused:true});
    expect(api.create).toHaveBeenCalledTimes(2);
    await post('orders',order(),'b').expect(409);
    await post(first.id+'/cancel',{},'b').expect(404);
    await post(first.id+'/cancel',{}).expect(200,{status:'cancelled'});
    await post(first.id+'/cancel',{}).expect(200,{status:'cancelled'});
    expect(await stock()).toBe(2);

    const failed=await create(order());
    const failure=attempt(failed,'failed').entity;
    await deliver({...failure,captured:true}).expect(409);
    expect(await stock()).toBe(0);
    await deliver(failure).expect(200,{status:'failed'});
    await deliver(failure).expect(200,{status:'failed'});
    expect(await stock()).toBe(2);
    const expired=await create(order());
    await db.exec("UPDATE bazaar.payment_orders SET expires_at=now()-interval '1 minute' WHERE status='pending'");
    await deliver(attempt(expired,'captured').entity).expect(200,{status:'review'});
    expect(await stock()).toBe(2);

    const last=await create(order());
    const {evidence,entity}=attempt(last,'captured');
    const verify=last.id+'/verify';
    await post(verify,evidence,'b').expect(404);
    await post(verify,{...evidence,razorpay_signature:'0'.repeat(64)}).expect(400);
    expect(api.payment).not.toHaveBeenCalled();
    await deliver(entity,true).expect(400);
    await deliver({...entity,amount:1}).expect(409);
    await deliver({...entity,currency:'USD'}).expect(409);
    api.payment.mockRejectedValueOnce(new Error('Simulated verification timeout'))
      .mockResolvedValueOnce({...entity,order_id:first.providerOrder})
      .mockResolvedValueOnce({...entity,amount:100})
      .mockResolvedValueOnce({...entity,status:'authorized',captured:false});
    await post(verify,evidence).expect(503);
    await post(verify,evidence).expect(409);
    await post(verify,evidence).expect(409);
    await post(verify,evidence).expect(200,{status:'pending'});
    expect((await history('a')).find(o=>o.orderNumber===last.id).status).toBe('pending');
    await post(verify,evidence).expect(200,{status:'paid'});
    await post(verify,evidence).expect(200,{status:'paid'});
    await deliver(entity).expect(200,{status:'paid'});
    await deliver(entity).expect(200,{status:'paid'});
    await deliver({...entity,id:'pay_simOther'}).expect(409);
    await deliver({...entity,status:'failed',captured:false}).expect(200,{status:'paid'});
    expect(await stock()).toBe(0);
    expect(await history('b')).toEqual([]);
    const orders=await history('a');
    expect(orders.map(o=>o.status).sort()).toEqual(['cancelled','failed','paid','review']);
    expect(orders.find(o=>o.status==='paid')).toMatchObject({
      orderNumber:last.id,total:246.9,items:[{qty:2,unitPrice:123.45}]});
    const staff=(await admin('accounts_admin').expect(200)).body.orders;
    expect(staff).toHaveLength(4);
    expect(staff.find(o=>o.id===last.id).status).toBe('paid');
    expect(Object.keys(staff[0]).sort()).toEqual(['amount','created_at','id','status']);
    expect((await query('SELECT shopper FROM bazaar.cart_lines')).rows).toEqual([{shopper:'b'}]);
    expect(network).not.toHaveBeenCalled();
  }finally{
    vi.doUnmock('../src/store/postgres.js');
    vi.doUnmock('../src/store/razorpay.js');
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await db.close();
  }
});
