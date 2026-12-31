import {createHash,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {lockedDelivery,deliveryCharge} from './delivery.js';
import {transaction} from './postgres.js';
import {INDIAN_STATES} from '../shared/shipping.mjs';

const field=z.string().trim().min(1).max(150).regex(/^[^\r\n]+$/);
export const deliveryAddress=z.object({
    name:field,phone:z.string().regex(/^[6-9]\d{9}$/),house:field,street:field,area:field,
    city:field,state:z.enum(INDIAN_STATES),country:z.literal('India'),pin:z.string().regex(/^[1-9]\d{5}$/),
    landmark:z.string().trim().max(150).optional(),instructions:z.string().trim().max(300).optional(),
  }).strict();

const draft=z.object({
  requestId:z.string().uuid(),
  lines:z.array(z.object({id:z.string().uuid(),qty:z.number().int().min(1).max(50)}).strict()).min(1).max(100),
  expectedPaise:z.number().int().positive(),
  delivery:deliveryAddress,
}).strict();

const ensure=(ok,message,status=409)=>{
  if(!ok)throw Object.assign(new Error(message),{status});
};

export async function codHistory(db,owner){
  const {rows}=await db.query(`
    SELECT id,created_at,status,collected_at,shipping_paise,total_paise,items FROM bazaar.cod_orders
    WHERE shopper=$1 ORDER BY created_at DESC,id DESC`,[owner]);
  return rows.map(row=>({
    paymentStatus:paymentLabel(row),shippingFee:Number(row.shipping_paise)/100,
    subtotal:(Number(row.total_paise)-Number(row.shipping_paise))/100,
    orderNumber:row.id,createdAt:row.created_at,orderStatus:row.status,total:Number(row.total_paise)/100,
    paymentMethod:'COD',
    items:row.items.map(({name,qty,unitPaise,selectedSize,selectedColour})=>
      ({name,qty,unitPrice:unitPaise/100,selectedSize,selectedColour})),
  }));
}

export async function trackCodOrder(db,orderNumber,phone){
  const cleanId=String(orderNumber||'').trim();
  const cleanPhone=String(phone||'').trim().replace(/^\+91/,'');
  if(!z.string().uuid().safeParse(cleanId).success||!/^[6-9]\d{9}$/.test(cleanPhone))return null;
  const {rows}=await db.query(`
    SELECT id,created_at,status,collected_at,shipping_paise,total_paise,items
    FROM bazaar.cod_orders WHERE id=$1 AND delivery->>'phone'=$2`,[cleanId,cleanPhone]);
  const row=rows[0];
  if(!row)return null;
  return {
    orderNumber:row.id,
    createdAt:row.created_at,
    orderStatus:Object.keys(uiStatuses).find(k=>uiStatuses[k]===row.status)||row.status,
    paymentStatus:paymentLabel(row),
    paymentMethod:'COD',
    pickupOnCampus:false,
    subtotal:(Number(row.total_paise)-Number(row.shipping_paise))/100,
    discountAmount:0,
    shippingFee:Number(row.shipping_paise)/100,
    total:Number(row.total_paise)/100,
    items:row.items.map(({name,qty,unitPaise,selectedSize,selectedColour})=>
      ({name,qty,unitPrice:unitPaise/100,selectedSize,selectedColour})),
  };
}

const whatsappDraft=z.object({
  requestId:z.string().uuid(),
  lines:z.array(z.object({
    productId:z.string().min(1).max(120),
    qty:z.number().int().min(1).max(50),
    selectedSize:z.string().max(80).optional().default(''),
    selectedColour:z.string().max(80).optional().default(''),
  }).strict()).min(1).max(100),
  delivery:deliveryAddress,
}).strict();

export async function recordWhatsAppOrder(db,admin,body){
  ensure(['super_admin','cdft_admin'].includes(admin?.role),'Access denied.',403);
  const parsed=whatsappDraft.safeParse(body);
  ensure(parsed.success,'Check the delivery details and selected products.',400);
  const {requestId,lines,delivery}=parsed.data;
  const hash=createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
  return transaction(async c=>{
    // Serialize duplicate admin submissions before the first stock lock.
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text,0))',[requestId.toLowerCase()]);
    const previous=(await c.query(
      'SELECT id,request_hash FROM bazaar.cod_orders WHERE shopper IS NULL AND request_id=$1',[requestId])).rows[0];
    if(previous){
      ensure(previous.request_hash===hash,'Order request changed.');
      return {order:(await adminOrders(c,admin.role,previous.id))[0],reused:true};
    }
    const policy=await lockedDelivery(c);
    const ordered=[...lines].sort((a,b)=>Buffer.compare(Buffer.from(a.productId),Buffer.from(b.productId)));
    const items=[];
    let subtotal=0;
    for(const line of ordered){
      const product=(await c.query(
        `UPDATE bazaar.inventory SET stock=stock-$1
         WHERE product=$2 AND active AND stock>=$1 RETURNING name,price_paise,sizes,colours`,
        [line.qty,line.productId])).rows[0];
      ensure(product,'Insufficient stock or inactive product.');
      for(const [allowed,value] of [[product.sizes,line.selectedSize],[product.colours,line.selectedColour]]){
        ensure(allowed.length ? !!value && allowed.includes(value) : !value,'Product option unavailable.');
      }
      const unitPaise=Number(product.price_paise);
      ensure(Number.isSafeInteger(unitPaise)&&unitPaise>0,'Price unavailable.');
      subtotal+=line.qty*unitPaise;
      items.push({product:line.productId,name:product.name,qty:line.qty,unitPaise,
        selectedSize:line.selectedSize,selectedColour:line.selectedColour});
    }
    const shippingPaise=deliveryCharge(policy,delivery,subtotal);
    const total=subtotal+shippingPaise;
    ensure(Number.isSafeInteger(total),'Invalid total.');
    const orderNumber=randomUUID();
    await c.query(`INSERT INTO bazaar.cod_orders
      (id,shopper,request_id,request_hash,channel,recorded_by,delivery,items,shipping_paise,total_paise)
      VALUES($1,NULL,$2,$3,'whatsapp',$4,$5,$6,$7,$8)`,
      [orderNumber,requestId,hash,admin.id,delivery,JSON.stringify(items),shippingPaise,total]);
    await c.query("INSERT INTO bazaar.cod_events(order_id,action,actor) VALUES($1,'Order Placed',$2)",[orderNumber,admin.id]);
    return {order:(await adminOrders(c,admin.role,orderNumber))[0],reused:false};
  },db);
}

// No live writer or tariff is configured. Never take owner or shipping from the request body.
export const quoteCodOrder=(db,owner,body)=>calculate(db,owner,body,true);
export const persistCodOrder=(db,owner,body)=>calculate(db,owner,body,false);
async function calculate(db,owner,body,quote){
  const parsed=(quote?draft.omit({expectedPaise:true}):draft).safeParse(body);
  ensure(parsed.success,'Check the delivery details and selected lines.',400);
  const {requestId,lines,delivery,expectedPaise}=parsed.data;
  const requested=new Map(lines.map(line=>[line.id,line.qty]));
  ensure(requested.size===lines.length,'Duplicate cart line.',400);
  const hash=createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
  return transaction(async c=>{
    const account=await c.query('SELECT id FROM bazaar.shoppers WHERE id=$1 FOR UPDATE',[owner]);
    ensure(account.rows.length===1,'Sign in again.',401);
    const previous=!quote && (await c.query(
      'SELECT id,request_hash FROM bazaar.cod_orders WHERE shopper=$1 AND request_id=$2',[owner,requestId])).rows[0];
    if(previous){
      ensure(previous.request_hash===hash,'Order request changed.');
      return {orderNumber:previous.id,reused:true};
    }
    const selection=[owner,[...requested.keys()]];
    const cart=(await c.query(`SELECT product,id,qty,options FROM bazaar.cart_lines
      WHERE shopper=$1 AND id=ANY($2::text[]) ORDER BY product COLLATE "C",id FOR UPDATE`,selection)).rows;
    ensure(cart.length===lines.length && cart.every(l=>requested.get(l.id)===l.qty),'Cart changed.');
    const items=[];
    const policy=await lockedDelivery(c);
    let subtotal=0;
    const required=new Map();
    for(const line of cart){
      required.set(line.product,(required.get(line.product)||0)+line.qty);
      const {selectedSize,selectedColour,personalisationNote}=line.options;
      ensure(!personalisationNote,'Customisation unavailable.');
      const product=(await c.query(quote?
        'SELECT name,price_paise,sizes,colours FROM bazaar.inventory WHERE product=$2 AND active AND stock>=$1 FOR SHARE':
        `UPDATE bazaar.inventory SET stock=stock-$1
        WHERE product=$2 AND active AND stock>=$1 RETURNING name,price_paise,sizes,colours`,
        [quote?required.get(line.product):line.qty,line.product])).rows[0];
      ensure(product,'Insufficient stock or inactive product.');
      for(const [allowed,value] of [[product.sizes,selectedSize],[product.colours,selectedColour]]){
        ensure(allowed.length ? !!value && allowed.includes(value) : !value,'Product option unavailable.');
      }
      const unitPaise=Number(product.price_paise);
      ensure(Number.isSafeInteger(unitPaise)&&unitPaise>0,'Price unavailable.');
      subtotal+=line.qty*unitPaise;
      items.push({product:line.product,name:product.name,qty:line.qty,unitPaise,selectedSize,selectedColour});
    }
    const shippingPaise=deliveryCharge(policy,delivery,subtotal);
    const total=subtotal+shippingPaise;
    ensure(Number.isSafeInteger(total),'Invalid total.');
    if(quote)return {subtotalPaise:subtotal,shippingPaise,totalPaise:total};
    ensure(total===expectedPaise,'Price changed.');
    const orderNumber=randomUUID();
    await c.query(`INSERT INTO bazaar.cod_orders
      (id,shopper,request_id,request_hash,delivery,items,shipping_paise,total_paise)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [orderNumber,owner,requestId,hash,delivery,JSON.stringify(items),shippingPaise,total]);
    await c.query("INSERT INTO bazaar.cod_events(order_id,action,actor) VALUES($1,'Order Placed',$2)",[orderNumber,owner]);
    await c.query('DELETE FROM bazaar.cart_lines WHERE shopper=$1 AND id=ANY($2::text[])',selection);
    return {orderNumber,reused:false};
  },db);
}

const steps=['Order Placed','Confirmed','Packed','Out for Delivery','Delivered'];
const uiStatuses={New:'Order Placed',Confirmed:'Confirmed',Packed:'Packed',Shipped:'Out for Delivery',Delivered:'Delivered',Cancelled:'Cancelled'};
function paymentLabel(row){
  return row.collected_at?'COD collected':row.status==='Cancelled'?'Cancelled':'COD pending';
}
export async function adminOrders(db,role,id=null,restricted=false){
  const fulfil=['super_admin','cdft_admin'].includes(role);
  ensure(fulfil||role==='accounts_admin','Access denied.',403);
  const {rows}=await db.query(
    // A whole-row conversion requires SELECT on private columns even if only channel is extracted.
    'SELECT id,created_at,status,items,collected_at,total_paise,shipping_paise'+
    (restricted?'':',channel')+
    (fulfil&&!restricted?',delivery':'')+
    ' FROM bazaar.cod_orders'+(id?' WHERE id=$1':'')+' ORDER BY created_at DESC,id DESC',id?[id]:[]);
  return rows.map(row=>{
    const d=row.delivery;
    return {
      id:row.id,orderNumber:row.id,createdAt:row.created_at,method:'COD',paymentMethod:'COD',
      channel:restricted?null:row.channel==='whatsapp'?'whatsapp':'website',
      orderStatus:Object.keys(uiStatuses).find(k=>uiStatuses[k]===row.status),
      paymentStatus:paymentLabel(row),cod:true,readOnly:restricted,
      subtotal:(Number(row.total_paise)-Number(row.shipping_paise))/100,
      total:Number(row.total_paise)/100,shippingFee:Number(row.shipping_paise)/100,discountAmount:0,
      items:row.items.map(({name,qty,unitPaise,selectedSize,selectedColour})=>
        ({name,qty,unitPrice:unitPaise/100,selectedSize,selectedColour})),
      ...(fulfil&&!restricted?{customerName:d.name,phone:d.phone,notes:d.instructions,
        address:[d.house,d.street,d.area,d.landmark,d.city,d.state,d.pin,d.country].filter(Boolean).join(', ')}:{})
    };
  });
}

// Cancellation needs a separately approved operational policy. Never accept approval from a request body.
export async function changeCod(db,admin,id,action,{allowCancellation=false}={}){
  const collect=action==='collect';
  ensure((collect?['super_admin','accounts_admin']:['super_admin','cdft_admin']).includes(admin.role),'Access denied.',403);
  ensure(z.string().uuid().safeParse(id).success && (collect||Object.hasOwn(uiStatuses,action)),'Invalid order update.',400);
  return transaction(async c=>{
    const row=(await c.query('SELECT status,items,collected_at FROM bazaar.cod_orders WHERE id=$1 FOR UPDATE',[id])).rows[0];
    ensure(row,'Order not found.',404);
    const next=collect?'COD collected':uiStatuses[action];
    if(collect){
      ensure(row.status==='Delivered'&&!row.collected_at,'Collection unavailable.');
      await c.query('UPDATE bazaar.cod_orders SET collected_at=now() WHERE id=$1',[id]);
    }else{
      ensure(!row.collected_at&&steps.includes(row.status)&&row.status!=='Delivered','Order already closed.');
      if(next==='Cancelled'){
        ensure(allowCancellation===true,'Cancellation policy pending approval.',503);
        await restoreItems(c,row.items);
      }else ensure(steps[steps.indexOf(row.status)+1]===next,'Invalid fulfilment transition.');
      await c.query('UPDATE bazaar.cod_orders SET status=$1 WHERE id=$2',[next,id]);
    }
    await c.query('INSERT INTO bazaar.cod_events(order_id,action,actor) VALUES($1,$2,$3)',[id,next,admin.id]);
    return (await adminOrders(c,admin.role,id))[0];
  },db);
}

async function restoreItems(c,items){
  for(const item of [...items].sort((a,b)=>Buffer.compare(Buffer.from(a.product),Buffer.from(b.product)))){
    const result=await c.query('UPDATE bazaar.inventory SET stock=stock+$1 WHERE product=$2',[item.qty,item.product]);
    ensure(result.rowCount===1,'Cannot restore inventory.');
  }
}

// The allowlist is supplied by the server, never by customer input.
export async function cancelOwnedCod(db,owner,id,allowed=[]){
  ensure(typeof owner==='string'&&owner.length>0, 'Sign in again.',401);
  ensure(z.string().uuid().safeParse(id).success,'Order unavailable.',404);
  ensure(Array.isArray(allowed)&&allowed.length,'Cancellation unavailable.',503);
  return transaction(async c=>{
    const row=(await c.query(
      'SELECT status,items,collected_at FROM bazaar.cod_orders WHERE id=$1 AND shopper=$2 FOR UPDATE',[id,owner])).rows[0];
    ensure(row,'Order unavailable.',404);
    ensure(!row.collected_at&&steps.includes(row.status)&&row.status!=='Delivered'&&allowed.includes(row.status),
      'Order cannot be cancelled.',409);
    await restoreItems(c,row.items);
    await c.query("UPDATE bazaar.cod_orders SET status='Cancelled' WHERE id=$1",[id]);
    await c.query("INSERT INTO bazaar.cod_events(order_id,action,actor) VALUES($1,'Cancelled',$2)",[id,owner]);
  },db);
}
