import {it,expect,vi} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID,createHmac} from 'node:crypto';
import {gateway,reserve,webhook,cancel,expireOrders,confirm} from '../src/store/razorpay.js';

it('rejects live mode and incomplete test settings',()=>{
  expect(gateway({RAZORPAY_TEST_ENABLED:'true',RAZORPAY_KEY_ID:'rzp_live_'})).toBeNull();
  expect(gateway({})).toBeNull();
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
    expect(await reserve(pool,api,'a',original)).toEqual(first);
    expect(await reserve(pool,api,'a',input())).toEqual(first);
    expect(api.create).toHaveBeenCalledTimes(1);
    await expect(reserve(pool,api,'b',input())).rejects.toThrow('stock');
    await expect(cancel(pool,'b',first.id)).rejects.toThrow('unavailable');
    expect(await stock()).toBe(1);
    expect(await cancel(pool,'a',first.id)).toEqual({status:'cancelled'});
    expect(await event(payment(first,'captured'))).toEqual({status:'review'});
    expect(await stock()).toBe(3);
    const second=await reserve(pool,api,'a',input());
    expect(await event(payment(second,'failed'))).toEqual({status:'failed'});
    expect(await event(payment(second,'failed'))).toEqual({status:'failed'});
    expect(await stock()).toBe(3);
    await reserve(pool,api,'a',input());
    await db.exec("UPDATE bazaar.payment_orders SET expires_at=now()-interval '1 minute' WHERE status='pending'");
    expect(await expireOrders(pool)).toBe(1);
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
