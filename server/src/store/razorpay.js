import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';

export class CheckoutError extends Error {
  constructor(message,status=409){super(message);this.status=status;}
}
const ensure=(ok,message='Payment evidence could not be verified.',status)=>{
  if(!ok) throw new CheckoutError(message,status);
};
const sha=raw=>createHash('sha256').update(raw).digest('hex');
const providerId=id=>typeof id==='string' && /^pay_[a-zA-Z0-9]{1,64}$/.test(id);
function verify(raw,signature,secret){
  ensure(typeof signature==='string' && /^[a-f0-9]{64}$/.test(signature) &&
    timingSafeEqual(createHmac('sha256',secret).update(raw).digest(),Buffer.from(signature,'hex')),
    'Invalid signature.',400);
}

export function gateway(config){
  const {RAZORPAY_KEY_ID:key,RAZORPAY_KEY_SECRET:secret,RAZORPAY_WEBHOOK_SECRET:webhook}=config;
  // Only explicit development configuration may contact the test provider.
  if(config.NODE_ENV!=='development'||config.RAZORPAY_TEST_ENABLED!=='true'||
    !/^rzp_test_[a-zA-Z0-9]+$/.test(key)||
    ![secret,webhook].every(value=>typeof value==='string' && value.trim() && value===value.trim() && !value.startsWith('<'))||
    webhook===secret) return null;
  async function request(path,body){
    const result=await fetch('https://api.razorpay.com/v1/'+path,{
      method:body?'POST':'GET',signal:AbortSignal.timeout(8000),redirect:'error',
      headers:{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64'),'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    ensure(result.ok,'Test payment service unavailable.',502);
    return result.json();
  }
  return {key,secret,webhook,create:body=>request('orders',body),payment:id=>request('payments/'+id)};
}

async function transaction(pool,work){
  const db=await pool.connect();
  try {
    await db.query('BEGIN');
    const result=await work(db);
    await db.query('COMMIT');
    return result;
  }catch(error){
    await db.query('ROLLBACK');
    throw error;
  }finally{db.release();}
}

class MissingInventory extends CheckoutError {}
async function release(db,order,status){
  if(order.status!=='pending')return order.status;
  for(const line of order.items){
    const restored=await db.query('UPDATE bazaar.inventory SET stock=stock+$1 WHERE product=$2 RETURNING product',[line.qty,line.product]);
    if(restored.rows.length!==1)throw new MissingInventory('Inventory reconciliation required.',503);
  }
  await db.query('UPDATE bazaar.payment_orders SET status=$1 WHERE id=$2',[status,order.id]);
  return status;
}
export async function expireOrders(pool){
  return transaction(pool,async db=>{
    const {rows}=await db.query("SELECT * FROM bazaar.payment_orders WHERE status='pending' AND expires_at<=now() ORDER BY expires_at LIMIT 25 FOR UPDATE SKIP LOCKED");
    let released=0;
    for(const order of rows){
      // A retired SKU must not prevent unrelated checkouts or partially restore a cart.
      await db.query('SAVEPOINT release_order');
      try{
        await release(db,order,'expired');
        released++;
      }catch(error){
        if(!(error instanceof MissingInventory))throw error;
        await db.query('ROLLBACK TO SAVEPOINT release_order');
        console.warn('Expired test reservation needs inventory reconciliation.');
      }
      await db.query('RELEASE SAVEPOINT release_order');
    }
    return released;
  });
}
const response=order=>({id:order.id,amount:Number(order.amount),providerOrder:order.provider_order,status:order.status});
export function reserve(pool,api,owner,{requestId,lines,expectedAmount}){
  return transaction(pool,async db=>{
    await db.query('SELECT id FROM bazaar.shoppers WHERE id=$1 FOR UPDATE',[owner]);
    const {rows:[previous]}=await db.query(
      "SELECT *,expires_at<=clock_timestamp() AS expired FROM bazaar.payment_orders WHERE shopper=$1 AND (request_id=$2 OR status='pending') ORDER BY (request_id=$2) DESC LIMIT 1 FOR UPDATE",
      [owner,requestId]);
    const requested=new Map(lines.map(line=>[line.id,line.qty]));
    ensure(requested.size===lines.length,'Duplicate cart line.',400);
    const matches=items=>items.length===lines.length && items.every(item=>requested.get(item.id)===item.qty);
    if(previous){
      ensure(matches(previous.items)&&Number(previous.amount)===expectedAmount,'Finish the previous checkout or wait 15 minutes.');
      if(previous.status==='pending' && previous.expired){
        previous.status=await release(db,previous,'expired');
      }
      return {...response(previous),reused:true};
    }
    const {rows:cart}=await db.query('SELECT * FROM bazaar.cart_lines WHERE shopper=$1 ORDER BY product,id FOR UPDATE',[owner]);
    ensure(cart.length>0 && matches(cart),'Cart changed. Refresh before paying.');
    const items=[];
    let amount=0;
    for(const line of cart){
      const {rows:[product]}=await db.query(
        'UPDATE bazaar.inventory SET stock=stock-$1 WHERE product=$2 AND active AND stock>=$1 RETURNING *',[line.qty,line.product]);
      ensure(product && Number(product.price_paise)>0,'Product unavailable or insufficient stock.');
      const opts=line.options;
      for(const [values,chosen] of [[product.sizes,opts.selectedSize],[product.colours,opts.selectedColour]]){
        ensure(!chosen || values?.includes(chosen),'Product option unavailable.');
      }
      amount+=Number(product.price_paise)*line.qty;
      items.push({product:line.product,id:line.id,name:product.name,qty:line.qty,options:opts,unitPrice:Number(product.price_paise)/100});
    }
    ensure(amount===expectedAmount,'Price changed. Refresh before paying.');
    const id=randomUUID();
    // No payment is possible until the provider order ID is returned after commit.
    const remote=await api.create({amount,currency:'INR',receipt:id});
    ensure(/^order_[a-zA-Z0-9]+$/.test(remote.id)&&remote.amount===amount&&remote.currency==='INR'&&remote.receipt===id&&remote.status==='created');
    const {rows:[order]}=await db.query(
      'INSERT INTO bazaar.payment_orders(id,shopper,request_id,amount,items,provider_order) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
      [id,owner,requestId,amount,JSON.stringify(items),remote.id]);
    return response(order);
  });
}

export function cancel(pool,owner,id){
  return transaction(pool,async db=>{
    const {rows:[order]}=await db.query('SELECT * FROM bazaar.payment_orders WHERE id=$1 AND shopper=$2 FOR UPDATE',[id,owner]);
    ensure(order,'Order unavailable.',404);
    return {status:await release(db,order,'cancelled')};
  });
}

async function settle(pool,payment,eventHash){
  return transaction(pool,async db=>{
    const {rows:[order]}=await db.query('SELECT *,expires_at<=clock_timestamp() AS expired FROM bazaar.payment_orders WHERE provider_order=$1 FOR UPDATE',[payment.order_id]);
    ensure(order && providerId(payment.id) && payment.amount===Number(order.amount) && payment.currency==='INR');
    ensure(payment.status==='captured' || payment.captured===false);
    if(eventHash){
      const result=await db.query('INSERT INTO bazaar.payment_events(event_hash,order_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING event_hash',[eventHash,order.id]);
      if(!result.rows.length)return {status:order.status};
    }
    if(payment.status==='failed')return {status:await release(db,order,'failed')};
    if(payment.status==='authorized')return {status:order.status};
    ensure(payment.status==='captured' && payment.captured===true);
    if(order.provider_payment){
      ensure(order.provider_payment===payment.id);
      return {status:order.status};
    }
    if(order.expired)await release(db,order,'expired');
    // Captures arriving after release require manual reconciliation, never fulfil twice.
    const status=order.status==='pending'&&!order.expired?'paid':'review';
    await db.query('UPDATE bazaar.payment_orders SET status=$1,provider_payment=$2 WHERE id=$3',[status,payment.id,order.id]);
    if(status==='paid')for(const item of order.items){
      await db.query('DELETE FROM bazaar.cart_lines WHERE shopper=$1 AND id=$2 AND product=$3 AND qty=$4 AND options=$5',[order.shopper,item.id,item.product,item.qty,JSON.stringify(item.options)]);
    }
    return {status};
  });
}

export async function confirm(pool,api,owner,id,body){
  const {rows:[order]}=await pool.query('SELECT provider_order FROM bazaar.payment_orders WHERE id=$1 AND shopper=$2',[id,owner]);
  ensure(order,'Order unavailable.',404);
  const pid=body.razorpay_payment_id;
  ensure(providerId(pid)&&order.provider_order===body.razorpay_order_id);
  verify(order.provider_order+'|'+pid,body.razorpay_signature,api.secret);
  const payment=await api.payment(pid);
  ensure(payment.id===pid&&payment.order_id===order.provider_order);
  return settle(pool,payment);
}

export async function webhook(pool,api,raw,signature){
  ensure(Buffer.isBuffer(raw),'Expected a JSON webhook.',400);
  verify(raw,signature,api.webhook);
  let event;
  try{event=JSON.parse(raw.toString('utf8'));}
  catch{throw new CheckoutError('Malformed webhook.',400);}
  ensure(typeof event?.event==='string','Malformed webhook.',400);
  if(!['payment.captured','payment.failed'].includes(event.event))return {ignored:true};
  const payment=event.payload?.payment?.entity;
  ensure(payment && event.event==='payment.'+payment.status);
  return settle(pool,payment,sha(raw));
}
