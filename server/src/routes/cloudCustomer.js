import {customerReviews} from './reviews.js';
import {publicShopper} from '../store/shopperIdentity.js';
import {Router} from 'express';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from '../store/postgres.js';
import {cancelOwnedCod,codHistory,persistCodOrder,quoteCodOrder,deliveryAddress} from '../store/codOrders.js';
import {catalogue} from '../store/catalogue.js';
import {overlaps,allowedBookingChange,withinHours,bookable,openTimes} from '../store/slots.js';
import {serviceAddress} from '../store/serviceAddress.js';
import {approvedPolicy} from '../store/delivery.js';
import {isDeepStrictEqual} from 'node:util';
import {design,change,requestFields,bookingFields} from './account.routes.js';
import {blockPurchases,blockSubmissions,isSubmissionsDisabled,isPurchasesDisabled} from '../middleware/previewGuard.js';
import {submissionLimiter} from '../middleware/rateLimiter.js';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export const handler=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(e=>{
  if(e.code==='23505')return res.status(409).json({message:'Conflicting request.'});
  next(e);
});
const read=(schema,x)=>{const p=schema.safeParse(x);if(!p.success)fail(400,'Check the submitted fields.');return p.data};
const profile=z.object({name:z.string().trim().min(2).max(100),phone:z.string().regex(/^[6-9][0-9]{9}$/)}).strict();
const quantity=z.object({cartKey:z.string().uuid(),qty:z.number().int().min(1).max(50)}).strict();
const future=b=>Date.parse(b.eventDate+'T'+b.timeSlot+':00+05:30')>Date.now();
const owned=async(table,id)=>(await pool.query('SELECT data FROM bazaar.'+table+' WHERE shopper=$1 ORDER BY data->>\'createdAt\' DESC',[id])).rows.map(r=>r.data);
export async function cloudSnapshot(user){
  const q=async sql=>(await pool.query(sql,[user.id])).rows;
  const [p,cart,wishes,bookings]=await Promise.all([
    q('SELECT name,phone FROM bazaar.shopper_profiles WHERE shopper=$1'),
    q('SELECT id,product,qty,options FROM bazaar.cart_lines WHERE shopper=$1'),
    q('SELECT product FROM bazaar.wishes WHERE shopper=$1'),owned('appointments',user.id)]);
  return {user:publicShopper(user,p[0]),cart:cart.map(r=>({...r.options,cartKey:r.id,productId:r.product,qty:r.qty})),
    wishlist:wishes.map(r=>r.product),bookings};
}

export async function appointment(id,owner,fields,create=false,db=pool,actor=owner){
  if(create) fields={...fields,serviceAddress:read(serviceAddress,fields.serviceAddress)};
  return transaction(async c=>{
    if(!actor || (owner && owner!==actor))fail(403,'Booking actor required.');
    // Schedule mutations lock service definitions in a consistent order, including date blocks.
    const services=(await c.query('SELECT data FROM bazaar.styling ORDER BY id FOR UPDATE')).rows.map(r=>r.data);
    const previous=(await c.query('SELECT shopper,data FROM bazaar.appointments WHERE id=$1 FOR UPDATE',[id])).rows[0];
    if(previous && owner && previous.shopper!==owner)fail(404,'Booking unavailable.');
    if(create && previous){
      const {phone,...rest}=fields;
      if(Object.entries(rest).every(([k,v])=>isDeepStrictEqual(previous.data[k],v))&&previous.data.whatsappNumber===phone.slice(-10))
        return previous.data;
      fail(409,'Booking already exists.');
    }
    if(!create && !previous)fail(404,'Booking unavailable.');
    const old=previous?.data;
    if(old && (fields.eventDate!==undefined || fields.timeSlot!==undefined) &&
      !['Pending','Confirmed'].includes(fields.status??old.status))fail(409,'Invalid appointment change.');
    if(old && owner && (old.status!=='Pending'||!future(old)))fail(409,'Only pending future appointments can change.');
    const service=services.find(s=>s.id===(old?.serviceId||fields.serviceId));
    const b={...old,...fields};
    if(create){
      if(!bookable(service))fail(409,'Service unavailable.');
      Object.assign(b,{id,status:'Pending',createdAt:new Date().toISOString(),durationMinutes:service.durationMinutes??null,
        startingPrice:service.startingPrice??null,serviceName:service.name,whatsappNumber:b.phone.slice(-10),
        bookingNumber:'MB-'+id.toUpperCase(),peopleCount:1,venueType:'Service address'});
      delete b.phone;
    }else if(!allowedBookingChange(old.status,b.status)||['Completed','Cancelled'].includes(old.status))
      fail(409,'Invalid booking transition.');
    if(['Pending','Confirmed'].includes(b.status)){
      if(!withinHours(service,b)||service.demo===true)fail(409,'Choose a time within the configured service hours.');
      // Use the booked duration. An interval ending exactly at midnight excludes the next day.
      const lastMinute=Date.parse(b.eventDate+'T'+b.timeSlot+':00Z')+60000*((b.durationMinutes||1)-1);
      if(!future(b)||!service?.isActive||!Number.isFinite(lastMinute)||
        (await c.query('SELECT id FROM bazaar.unavailable_dates WHERE date BETWEEN $1 AND $2',
          [b.eventDate,new Date(lastMinute).toISOString().slice(0,10)])).rows.length)
        fail(409,'Choose a future available date.');
      const rows=await c.query("SELECT data FROM bazaar.appointments WHERE service=$1 AND id<>$2 AND data->>'status' IN ('Confirmed','Pending')",[service.id,id]);
      // Pending requests with a known duration also hold the interval until cancelled.
      if(overlaps(b,rows.rows.map(r=>r.data),true))fail(409,'Choose another appointment.');
    }
    if(create)await c.query('INSERT INTO bazaar.appointments VALUES($1,$2,$3,$4)',[id,owner,service.id,b]);
    else await c.query('UPDATE bazaar.appointments SET data=$1 WHERE id=$2',[b,id]);
    await c.query('INSERT INTO bazaar.booking_events(appointment,actor,status) VALUES($1,$2,$3)',[id,actor,b.status]);
    return b;
  },db);
}

export function cloudCustomer(schemas,cod=null){
  const r=Router();
  r.use((req,res,next)=>req.shopper?next():res.status(401).json({message:'Sign in to continue.'}));
  customerReviews(r,handler);
  // The application mounts this router without a writer. Preview flags alone cannot enable ordering.
  const enabled=()=>cod?.enabled===true&&!isPurchasesDisabled()&&!isSubmissionsDisabled();
  r.get('/checkout',handler(async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    if(!enabled())return res.json({available:false});
    const {rows}=await cod.db.query('SELECT approved FROM bazaar.delivery_draft WHERE singleton AND active AND approved=draft');
    try { return res.json({available:true,rates:approvedPolicy(rows[0]?.approved).rates}); }
    catch { return res.json({available:false}); }

  }));
  r.route('/delivery-address').all((req,res,next)=>{
    res.set('Cache-Control','private, no-store');
    if(!enabled())return res.status(503).json({message:'Delivery details will be announced soon'});
    next();
  }).get(handler(async(req,res)=>{
    const result=await cod.db.query('SELECT details FROM bazaar.delivery_addresses WHERE shopper=$1',[req.shopper.id]);
    res.json({address:result.rows[0]?.details??null});
  })).put(handler(async(req,res)=>{
    const address=read(deliveryAddress,req.body);
    await cod.db.query('INSERT INTO bazaar.delivery_addresses(shopper,details) VALUES($1,$2) ON CONFLICT(shopper) DO UPDATE SET details=excluded.details',[req.shopper.id,address]);
    res.sendStatus(204);
  })).delete(handler(async(req,res)=>{
    await cod.db.query('DELETE FROM bazaar.delivery_addresses WHERE shopper=$1',[req.shopper.id]);
    res.sendStatus(204);
  }));
  r.post('/orders/quote',blockPurchases,blockSubmissions,submissionLimiter,handler(async(req,res)=>{
    if(!enabled())return res.status(503).json({message:'Delivery details will be announced soon'});
    res.set('Cache-Control','no-store').json(await quoteCodOrder(cod.db,req.shopper.id,req.body));
  }));
  r.post('/orders',blockPurchases,blockSubmissions,submissionLimiter,handler(async(req,res)=>{
    if(!enabled())return res.status(503).json({message:'Delivery checkout is not enabled.'});
    const order=await persistCodOrder(cod.db,req.shopper.id,req.body);
    res.status(order.reused?200:201).json({order});
  }));
  const cancellationStages=()=>enabled()&&Array.isArray(cod.cancelStages)?cod.cancelStages:[];
  r.post('/orders/:id/cancel',blockPurchases,blockSubmissions,submissionLimiter,handler(async(req,res)=>{
    if(!enabled())return res.sendStatus(503);
    await cancelOwnedCod(cod.db,req.shopper.id,req.params.id,cancellationStages());
    res.sendStatus(204);
  }));
  r.get('/history',handler(async(req,res)=>{
    const id=req.shopper.id;
    res.json({orders:(await codHistory(pool,id)).map(order=>({...order,
      cancellable:cancellationStages().includes(order.orderStatus)&&!['Delivered','Cancelled'].includes(order.orderStatus)})),bookings:(await owned('appointments',id)).map(b=>({...bookingFields(b),
      editable:!isSubmissionsDisabled()&&future(b)&&b.status==='Pending'})),
      customRequests:(await owned('design_requests',id)).map(requestFields)});
  }));
  r.get('/service-times',blockSubmissions,handler(async(req,res)=>{
    const {serviceId,date}=read(z.object({serviceId:z.string().uuid(),date:z.string().date()}).strict(),req.query);
    res.set('Cache-Control','private, no-store');
    res.json({times:await openTimes(pool,serviceId,date)});
  }));
  r.post('/bookings',blockSubmissions,submissionLimiter,handler(async(req,res)=>{
    const b=read(schemas().bookingInput,req.body);
    const saved=await appointment(b.id,req.shopper.id,b,true);
    res.status(201).json({booking:bookingFields(saved)});
  }));
  r.patch('/bookings/:id',blockSubmissions,handler(async(req,res)=>{
    res.json({booking:bookingFields(await appointment(req.params.id,req.shopper.id,read(change,req.body)))});
  }));
  r.post('/custom-requests',(_req,res)=>res.status(503).json({message:'Custom orders are unavailable.'}),blockSubmissions,submissionLimiter,handler(async(req,res)=>{
    const f=read(design,req.body),owner=req.shopper.id;
    if(!(await catalogue(true)).categories.some(c=>c.isActive&&c.name===f.categoryLabel&&!['services','offers','custom-order'].includes(c.slug)))
      fail(400,'Choose a product category.');
    const record=await transaction(async c=>{
      await c.query('SELECT id FROM bazaar.shoppers WHERE id=$1 FOR UPDATE',[owner]);
      const rows=await c.query('SELECT data FROM bazaar.design_requests WHERE shopper=$1',[owner]);
      const match=rows.rows.find(({data})=>Object.keys(f).every(k=>k==='id'||f[k]===data[k]));
      if(match?.data.id===f.id)return match.data;
      if(match)fail(409,'Request already submitted.');
      const data={...f,requestNumber:'CR-'+f.id.toUpperCase(),createdAt:new Date().toISOString(),status:'New',advancePaid:0,quotedPrice:null,whatsappConsent:false};
      await c.query('INSERT INTO bazaar.design_requests VALUES($1,$2,$3)',[f.id,owner,data]);
      return data;
    });
    res.status(201).json({customRequest:requestFields(record)});
  }));
  r.post('/profile',handler(async(req,res)=>{
    const {name,phone}=read(profile,req.body);
    await pool.query('INSERT INTO bazaar.shopper_profiles VALUES($1,$2,$3) ON CONFLICT(shopper) DO UPDATE SET name=$2,phone=$3',[req.shopper.id,name,phone]);
    res.json(await cloudSnapshot(req.shopper));
  }));
  r.post(['/cart','/wishlist','/quantity','/move'],handler(async(req,res)=>{
    const {cartKey,productId,qty,selectedSize,selectedColour,personalisationNote}=read(req.path==='/quantity'?quantity:schemas().item,req.body);
    const {products}=await catalogue(true),owner=req.shopper.id;
    await transaction(async c=>{
      await c.query('SELECT id FROM bazaar.shoppers WHERE id=$1 FOR UPDATE',[owner]);
      const lines=(await c.query('SELECT * FROM bazaar.cart_lines WHERE shopper=$1 FOR UPDATE',[owner])).rows;
      const current=cartKey&&lines.find(l=>l.id===cartKey);
      if(cartKey&&!current)fail(404,'Cart item unavailable.');
      const p=products.find(p=>p.id===(current?.product||productId)&&p.status==='active');
      if(!p||p.type!=='ready'||personalisationNote)fail(404,'Product unavailable.');
      if(req.path==='/wishlist')return c.query('INSERT INTO bazaar.wishes VALUES($1,$2) ON CONFLICT DO NOTHING',[owner,p.id]);
      const options=current?.options||{selectedSize,selectedColour,personalisationNote};
      if((options.selectedSize&&!p.sizes?.includes(options.selectedSize))||(options.selectedColour&&!p.colours?.includes(options.selectedColour)))fail(400,'Invalid product option.');
      const line=current||lines.find(l=>l.product===p.id&&Object.keys(options).every(k=>(options[k]??'')===(l.options[k]??'')));
      const count=qty+(cartKey?0:line?.qty||0);
      const total=lines.filter(l=>l.product===p.id&&l!==line).reduce((n,l)=>n+l.qty,count);
      if(count>50||(p.type==='ready'&&!(total<=p.stockQty)))fail(409,'Insufficient stock.');
      if(req.path==='/move'&&!(await c.query('DELETE FROM bazaar.wishes WHERE shopper=$1 AND product=$2 RETURNING product',[owner,p.id])).rows.length)fail(409,'Item no longer saved.');
      await c.query('INSERT INTO bazaar.cart_lines VALUES($1,$2,$3,$4,$5) ON CONFLICT(shopper,product,options) DO UPDATE SET qty=$4',[owner,line?.id||randomUUID(),p.id,count,options]);
    });
    res.json(await cloudSnapshot(req.shopper));
  }));
  r.delete(['/cart','/cart/:key','/wishlist/:id'],handler(async(req,res)=>{
    const {key,id}=req.params;
    await pool.query(id?'DELETE FROM bazaar.wishes WHERE shopper=$1 AND product=$2':
      'DELETE FROM bazaar.cart_lines WHERE shopper=$1'+(key?' AND id=$2':''),[req.shopper.id,...(id||key?[id||key]:[])]);
    res.json(await cloudSnapshot(req.shopper));
  }));
  r.use((req,res)=>res.status(404).json({message:'Unknown account operation.'}));
  return r;
}
