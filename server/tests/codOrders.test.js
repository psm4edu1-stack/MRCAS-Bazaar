import {it,expect,vi,beforeAll,afterAll} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import express from 'express';
import request from 'supertest';

const db=new PGlite();
const query=db.query.bind(db);
const pool={query,connect:async()=>({query,release(){}})};
const line=randomUUID();
const available=async()=> (await query("SELECT stock FROM bazaar.inventory WHERE product='sku'")).rows[0].stock;
const draft={
  requestId:randomUUID(),lines:[{id:line,qty:2}],expectedPaise:8400,
  delivery:{name:'Fixture',phone:'9000000000',house:'1',street:'Street',area:'Area',city:'City',country:'India',state:'Tamil Nadu',pin:'600001'}
};
let cloudCustomer;
beforeAll(async()=>{
  vi.doMock('../src/store/postgres.js',async()=>({...await vi.importActual('../src/store/postgres.js'),pool}));
  ({cloudCustomer}=await import('../src/routes/cloudCustomer.js'));
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE bazaar_runtime; GRANT USAGE ON SCHEMA public TO bazaar_runtime;');
  for(const name of ['base','cod_orders','cod_orders_channel','delivery_draft'])await db.exec(readFileSync(new URL('../sql/'+name+'.sql',import.meta.url),'utf8'));
  await db.exec(`
    GRANT USAGE ON SCHEMA bazaar TO bazaar_runtime;
    GRANT SELECT ON bazaar.appointments,bazaar.design_requests TO bazaar_runtime;
    INSERT INTO bazaar.shoppers VALUES ('a','a@example.invalid','x','x'),('b','b@example.invalid','x','x');
    INSERT INTO bazaar.inventory(product,stock,price_paise,name,active,sizes) VALUES ('sku',3,1200,'Fixture',true,ARRAY['M']);
    INSERT INTO bazaar.cart_lines VALUES ('a','other','sku',1,'{"selectedSize":"S"}');
  `);
  await query("INSERT INTO bazaar.cart_lines VALUES ('a',$1,'sku',2,$2),('b',$1,'sku',2,$2)",[line,{selectedSize:'M'}]);
},120000);

afterAll(async()=>{
  vi.doUnmock('../src/store/postgres.js');
  vi.unstubAllEnvs();
  await db.close();
});

function api(owner,cod=null){
  const app=express();
  app.use(express.json(),(req,res,next)=>{if(owner) req.shopper={id:owner};next()});
  app.use(cloudCustomer(()=>({}),cod));
  app.use((error,req,res,next)=>res.sendStatus(error.status||500));
  return request(app);
}
const writer={db:pool,enabled:true};
const post=(body,who='a',config=writer)=>api(who,config).post('/orders').send(body);

it('keeps actual checkout closed independently of flags',async()=>{
  vi.stubEnv('DISABLE_PURCHASES','true');
  await post(draft).expect(503);
  vi.stubEnv('DISABLE_PURCHASES','false');
  vi.stubEnv('DISABLE_SUBMISSIONS','false');
  await post(draft,'a',null).expect(503);
  await post(draft,'a',{db:pool}).expect(503);
  await api().get('/history').expect(401);
  await post(draft,null).expect(401);
  expect(await available()).toBe(3);
});

it('requires separate approval, activation and eligible PINs and quotes without mutations',async()=>{
  const {expectedPaise,...input}=draft;
  const quote=body=>api('a',writer).post('/orders/quote').send(body);
  const rule={tariff:'india-flat-v1',rates:{tamilNadu:6000,restOfIndia:10000},feePaise:null,eligible:['600001'],excluded:[],areas:'Area',exclusions:''};
  await post(draft).expect(503);
  await query('UPDATE bazaar.delivery_draft SET draft=$1',[rule]);
  await quote(input).expect(503);
  await expect(query('UPDATE bazaar.delivery_draft SET active=true')).rejects.toMatchObject({code:'23514'});
  await query('UPDATE bazaar.delivery_draft SET draft=$1,approved=$1,active=true',[{...rule,eligible:[]}]);
  expect((await api('a',writer).get('/checkout').expect(200)).body.available).toBe(false);
  await query('UPDATE bazaar.delivery_draft SET draft=$1,active=false',[rule]);
  await query('UPDATE bazaar.delivery_draft SET approved=draft,active=true');
  expect((await api('a',writer).get('/checkout').expect(200)).body.available).toBe(true);
  expect((await quote(input).expect(200)).body).toEqual({subtotalPaise:2400,shippingPaise:6000,totalPaise:8400});
  const {quoteCodOrder}=await import('../src/store/codOrders.js');
  for(const change of [{country:'France'},{country:undefined},{state:'TN'},{pin:'000000'},{pin:'12345'}])
    await expect(quoteCodOrder(pool,'a',{...input,delivery:{...input.delivery,...change}})).rejects.toMatchObject({status:400});
  await expect(quoteCodOrder(pool,'a',{...input,shippingPaise:0})).rejects.toMatchObject({status:400});
  await post({...draft,delivery:{...draft.delivery,pin:'600002'}}).expect(422);
  await post({...draft,delivery:{...draft.delivery,area:'outside'}}).expect(422);
  expect(await available()).toBe(3);
});

it('rejects alternate payment, pickup, spoofed ownership and duplicate cart lines',async()=>{
  for(const fields of [{payment:'UPI'},{pickup:true},{shopper:'b'},{lines:[...draft.lines,...draft.lines]}]){
    await post({...draft,...fields}).expect(400);
  }
  expect(await available()).toBe(3);
});

it('rolls back on stale prices, variants and unsupported customizations',async()=>{
  await post({...draft,expectedPaise:1000}).expect(409);
  for(const opts of [{selectedSize:'L'},{selectedSize:'M',personalisationNote:'custom'}]){
    await query("UPDATE bazaar.cart_lines SET options=$2 WHERE shopper='a' AND id=$1",[line,opts]);
    await post(draft).expect(409);
  }
  await query("UPDATE bazaar.cart_lines SET options=$2 WHERE shopper='a' AND id=$1",[line,{selectedSize:'M'}]);
  expect(await available()).toBe(3);
});

it('commits only selected lines once and rejects altered replays and insufficient stock',async()=>{
  const saved=(await post(draft).expect(201)).body.order;
  expect((await post(draft).expect(200)).body.order).toEqual({...saved,reused:true});
  await post({...draft,expectedPaise:1200}).expect(409);
  await post(draft,'b').expect(409);
  expect(await available()).toBe(1);
  expect((await query('SELECT shopper,id FROM bazaar.cart_lines ORDER BY shopper')).rows)
    .toEqual([{shopper:'a',id:'other'},{shopper:'b',id:line}]);
  expect((await query('SELECT payment_method,fulfilment FROM bazaar.cod_orders')).rows)
    .toEqual([{payment_method:'COD',fulfilment:'Delivery'}]);
});

it('accepts the full COD UUID through the public tracking route with exact phone binding',async()=>{
  const router=(await import('../src/routes/public.routes.js')).default;
  const http=request(express().use(express.json()).use(router));
  const {id:orderNumber}=(await query('SELECT id FROM bazaar.cod_orders')).rows[0];
  const track=phone=>http.post('/orders/track').send({orderNumber,phone});
  const result=await track(draft.delivery.phone).expect(200);
  expect(result.body.order.orderNumber).toBe(orderNumber);
  expect(result.body.order).not.toHaveProperty('delivery');
  expect(result.headers['cache-control']).toContain('no-store');
  await track('9999999999').expect(404);
  await track('999'+draft.delivery.phone).expect(404);
  vi.stubEnv('DISABLE_PURCHASES','true');
  try{await track(draft.delivery.phone).expect(503)}finally{vi.stubEnv('DISABLE_PURCHASES','false')}
});
it('does not accept a client cancellation policy or another shopper ID',async()=>{
  const {id}=(await query('SELECT id FROM bazaar.cod_orders')).rows[0];
  const path='/orders/'+id+'/cancel';
  await api('a',writer).post(path).send({allowCancellation:true}).expect(503);
  const allowed={...writer,cancelStages:['Order Placed']};
  await api('b',allowed).post(path).send({shopper:'a'}).expect(404);
  expect((await api('a',allowed).get('/history')).body.orders[0].cancellable).toBe(true);
  expect(await available()).toBe(1);
});

it('returns only session-owned history to the preview runtime, excluding delivery data',async()=>{
  await query('SET ROLE bazaar_runtime');
  try{
    await expect(query('SELECT delivery FROM bazaar.cod_orders')).rejects.toMatchObject({code:'42501'});
    await expect(query('DELETE FROM bazaar.cod_orders')).rejects.toMatchObject({code:'42501'});
    const history=(await api('a').get('/history').expect(200)).body;
    expect(history.orders).toMatchObject([{orderStatus:'Order Placed',subtotal:24,shippingFee:60,total:84,items:[{name:'Fixture',qty:2,unitPrice:12,selectedSize:'M'}]}]);
    expect(JSON.stringify(history)).not.toContain(draft.delivery.phone);
    expect((await api('b').get('/history?shopper=a').expect(200)).body.orders).toEqual([]);
  }finally{await query('RESET ROLE')}
});

it('isolates saved addresses and refuses anonymous or inactive checkout',async()=>{
  const resource='/delivery-address';
  await api().get(resource).expect(401);
  await api('a').put(resource).send(draft.delivery).expect(503);
  await api('a',writer).put(resource).send({...draft.delivery,shopper:'b'}).expect(400);
  await api('a',writer).put(resource).send(draft.delivery).expect(204);
  expect((await api('b',writer).get(resource+'?shopper=a')).body.address).toBeNull();
  expect((await api('a',writer).get(resource)).body.address).toEqual(draft.delivery);
  await api('a',writer).delete(resource).expect(204);
  expect((await api('a',writer).get(resource)).body.address).toBeNull();
  await query('UPDATE bazaar.delivery_draft SET active=false');
  expect((await api('a',writer).get('/checkout')).body.available).toBe(false);
  await post(draft,'b').expect(503);
  await query('UPDATE bazaar.delivery_draft SET active=true');
});
it('requires approved cancellation, restores stock once and records a durable event',async()=>{
  const {changeCod}=await import('../src/store/codOrders.js');
  const id=(await query('SELECT id FROM bazaar.cod_orders')).rows[0].id;
  const staff={role:'cdft_admin',id:'staff'};
  await expect(changeCod(pool,staff,id,'Cancelled')).rejects.toMatchObject({status:503});
  await expect(changeCod(pool,staff,id,'Delivered')).rejects.toMatchObject({status:409});
  expect(await available()).toBe(1);
  const cancel=()=>changeCod(pool,staff,id,'Cancelled',{allowCancellation:true});
  await cancel();
  await expect(cancel()).rejects.toMatchObject({status:409});
  expect(await available()).toBe(3);
  expect((await query('SELECT action FROM bazaar.cod_events ORDER BY id')).rows.map(r=>r.action)).toEqual(['Order Placed','Cancelled']);
});
it('requires distinct fulfilment and COD collection permissions and never auto-collects',async()=>{
  const {changeCod,adminOrders}=await import('../src/store/codOrders.js');
  const staff={role:'cdft_admin',id:'staff'}, finance={role:'accounts_admin',id:'accounts'};
  const id=(await post(draft,'b').expect(201)).body.order.orderNumber;
  const act=(actor,action)=>changeCod(pool,actor,id,action);
  await expect(act(finance,'Confirmed')).rejects.toMatchObject({status:403});
  await expect(act(staff,'collect')).rejects.toMatchObject({status:403});
  await expect(act(finance,'collect')).rejects.toMatchObject({status:409});
  await expect(adminOrders(pool,'marketing_admin')).rejects.toMatchObject({status:403});
  for(const stage of ['Confirmed','Packed','Shipped','Delivered']){
    expect((await act(staff,stage)).paymentStatus).toBe('COD pending');
  }
  const paid=await act(finance,'collect');
  expect(paid.paymentStatus).toBe('COD collected');
  expect(paid).not.toHaveProperty('address');
  expect(paid).not.toHaveProperty('phone');
  await expect(act(finance,'collect')).rejects.toMatchObject({status:409});
  await expect(changeCod(pool,staff,id,'Cancelled',{allowCancellation:true})).rejects.toMatchObject({status:409});
  expect(await available()).toBe(1);
});

it('runs restricted order and export reads without private column access',async()=>{
  const {adminOrders}=await import('../src/store/codOrders.js');
  await db.exec('SET ROLE bazaar_runtime');
  try{
    await expect(query('SELECT delivery FROM bazaar.cod_orders')).rejects.toMatchObject({code:'42501'});
    for(const role of ['super_admin','cdft_admin','accounts_admin']){
      const orders=await adminOrders(pool,role,null,true);
      expect(orders.length).toBeGreaterThan(0);
      for(const row of orders){
        expect(row.readOnly).toBe(true);
        expect(row).not.toHaveProperty('phone');
        expect(row).not.toHaveProperty('address');
        expect(row).not.toHaveProperty('customerName');
      }
    }
  }finally{await db.exec('RESET ROLE')}
});
