import {Router} from 'express';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from '../store/postgres.js';
import {catalogue} from '../store/catalogue.js';
import {overlaps,allowedBookingChange} from '../store/slots.js';
import {design,change,requestFields,bookingFields} from './account.routes.js';
import {blockSubmissions,isSubmissionsDisabled} from '../middleware/previewGuard.js';
import {submissionLimiter} from '../middleware/rateLimiter.js';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export const handler=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(e=>{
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
  return {user:{...user,...p[0]},cart:cart.map(r=>({...r.options,cartKey:r.id,productId:r.product,qty:r.qty})),
    wishlist:wishes.map(r=>r.product),bookings};
}

export async function appointment(id,owner,fields,create=false,db=pool){
  return transaction(async c=>{
    // Schedule mutations lock service definitions in a consistent order, including date blocks.
    const services=(await c.query('SELECT data FROM bazaar.styling ORDER BY id FOR UPDATE')).rows.map(r=>r.data);
    const previous=(await c.query('SELECT shopper,data FROM bazaar.appointments WHERE id=$1 FOR UPDATE',[id])).rows[0];
    if(previous && owner && previous.shopper!==owner)fail(404,'Booking unavailable.');
    if(create && previous){
      const {phone,...rest}=fields;
      if(Object.entries(rest).every(([k,v])=>previous.data[k]===v)&&previous.data.whatsappNumber===phone.slice(-10))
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
      if(!service?.isActive)fail(409,'Service unavailable.');
      Object.assign(b,{id,status:'Pending',createdAt:new Date().toISOString(),durationMinutes:service.durationMinutes??null,
        startingPrice:service.startingPrice??null,serviceName:service.name,whatsappNumber:b.phone.slice(-10),
        bookingNumber:'MB-'+id.toUpperCase(),peopleCount:1,venueType:'campus',venueAddress:'MRCAS'});
      delete b.phone;
    }else if(!allowedBookingChange(old.status,b.status)||['Completed','Cancelled'].includes(old.status))
      fail(409,'Invalid booking transition.');
    if(['Pending','Confirmed'].includes(b.status)){
      if(!future(b)||!service?.isActive||(await c.query('SELECT id FROM bazaar.unavailable_dates WHERE date=$1',[b.eventDate])).rows.length)
        fail(409,'Choose a future available date.');
      const rows=await c.query("SELECT data FROM bazaar.appointments WHERE service=$1 AND id<>$2 AND data->>'status' IN ('Confirmed','Pending')",[service.id,id]);
      if(overlaps(b,rows.rows.map(r=>r.data)))fail(409,'Choose another appointment.');
    }
    if(create)await c.query('INSERT INTO bazaar.appointments VALUES($1,$2,$3,$4)',[id,owner,service.id,b]);
    else await c.query('UPDATE bazaar.appointments SET data=$1 WHERE id=$2',[b,id]);
    return b;
  },db);
}

export function cloudCustomer(schemas){
  const r=Router();
  r.use((req,res,next)=>req.shopper?next():res.status(401).json({message:'Sign in to continue.'}));
  r.get('/history',handler(async(req,res)=>{
    const id=req.shopper.id;
    res.json({orders:[],bookings:(await owned('appointments',id)).map(b=>({...bookingFields(b),
      editable:!isSubmissionsDisabled()&&future(b)&&b.status==='Pending'})),
      customRequests:(await owned('design_requests',id)).map(requestFields)});
  }));
  r.post('/bookings',blockSubmissions,submissionLimiter,handler(async(req,res)=>{
    const b=read(schemas().bookingInput,req.body);
    const {bookingNumber}=await appointment(b.id,req.shopper.id,b,true);
    res.status(201).json({booking:{bookingNumber}});
  }));
  r.patch('/bookings/:id',blockSubmissions,handler(async(req,res)=>{
    res.json({booking:bookingFields(await appointment(req.params.id,req.shopper.id,read(change,req.body)))});
  }));
  r.post('/custom-requests',blockSubmissions,submissionLimiter,handler(async(req,res)=>{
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
      const p=products.find(p=>p.id===(current?.product||productId)&&p.status==='active');
      if(!p)fail(404,'Product unavailable.');
      if(req.path==='/wishlist')return c.query('INSERT INTO bazaar.wishes VALUES($1,$2) ON CONFLICT DO NOTHING',[owner,p.id]);
      const options=current?.options||{selectedSize,selectedColour,personalisationNote};
      if((options.selectedSize&&!p.sizes?.includes(options.selectedSize))||(options.selectedColour&&!p.colours?.includes(options.selectedColour)))fail(400,'Invalid product option.');
      const line=lines.find(l=>l.product===p.id&&Object.keys(options).every(k=>options[k]===l.options[k]));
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
