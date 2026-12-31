import {Router} from 'express';
import {z} from 'zod';
import {env} from '../config/env.js';
import {getDemoStore} from '../store/demoStore.js';
import {market,services} from '../store/market.js';
import {unavailable} from '../store/slots.js';
import {blockSubmissions,isSubmissionsDisabled} from '../middleware/previewGuard.js';
import {submissionLimiter} from '../middleware/rateLimiter.js';

// Mounted after shopperSession and the signed-in guard. Never infer ownership from contact data.
const router=Router();
const fail=(res,status,message)=>res.status(status).json({message});
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
const bookingFields=({id,bookingNumber,serviceName,eventDate,timeSlot,notes,status,serviceAddress,venueAddress})=>
  ({id,bookingNumber,serviceName,eventDate,timeSlot,notes,status,serviceAddress,venueAddress});
const orderFields=({orderNumber,createdAt,orderStatus,total,items})=>({
  orderNumber,createdAt,orderStatus,total,
  items:items.map(({name,qty,unitPrice,selectedColour,selectedSize})=>({name,qty,unitPrice,selectedColour,selectedSize}))
});
const requestFields=({requestNumber,categoryLabel,details,quantity,budget,neededBy,status,quotedPrice,createdAt})=>
  ({requestNumber,categoryLabel,details,quantity,budget,neededBy,status,quotedPrice,createdAt});
const parse=row=>JSON.parse(row.data);

router.get('/history',(req,res)=>{
  const db=market(), owner=req.shopper.id;
  const local=env.dataMode==='demo_store'?getDemoStore():null;
  const orders=(local?.orders||[]).filter(o=>o.shopperId===owner).map(orderFields);
  const bookings=db.prepare('SELECT data FROM appointments WHERE shopper=? ORDER BY rowid DESC')
    .all(owner).map(parse).map(b=>({...bookingFields(b),editable:env.allowDemo && !isSubmissionsDisabled() && b.status==='Pending' &&
      Date.parse(b.eventDate+'T'+b.timeSlot+':00+05:30')>Date.now()}));
  const legacy=(local?.serviceBookings||[]).filter(b=>b.shopperId===owner).map(bookingFields);
  const customRequests=db.prepare("SELECT data FROM design_requests WHERE json_extract(data,'$.shopperId')=? ORDER BY rowid DESC")
    .all(owner).map(parse).map(requestFields);
  res.json({orders,bookings:[...bookings,...legacy],customRequests});
});

const design=z.object({
  id:z.string().uuid(),customerName:z.string().trim().min(2).max(100),
  whatsappNumber:z.string().regex(/^[6-9][0-9]{9}$/),
  categoryLabel:z.string().trim().min(2).max(140),details:z.string().trim().min(10).max(1500),
  neededBy:z.string().date().refine(d=>d>today()),quantity:z.number().int().min(1).max(100),
  budget:z.number().positive().finite().refine(n=>Number.isSafeInteger(Math.round(n*100)) && Number(n.toFixed(2))===n)
}).strict();
router.post('/custom-requests',blockSubmissions,submissionLimiter,(req,res)=>{
  if(!env.allowDemo)return fail(res,503,'Custom submissions are unavailable.');
  const parsed=design.safeParse(req.body);
  if(!parsed.success)return fail(res,400,'Check the contact details, quantity, future date and budget.');
  const form=parsed.data,db=market();
  const store=getDemoStore();
  if(!store.categories.some(c=>c.isActive && c.name===form.categoryLabel && !['services','offers','custom-order'].includes(c.slug)))
    return fail(res,400,'Choose an available product category.');
  const record={...form,shopperId:req.shopper.id,requestNumber:'CR-'+form.id.toUpperCase(),
    createdAt:new Date().toISOString(),status:'New',advancePaid:0,quotedPrice:null,whatsappConsent:false};
  db.exec('BEGIN IMMEDIATE');
  try{
    const existing=db.prepare("SELECT data FROM design_requests WHERE json_extract(data,'$.shopperId')=?")
      .all(req.shopper.id).map(parse);
    const same=existing.find(x=>Object.keys(form).every(k=>k==='id'||x[k]===form[k]));
    if(same?.id===form.id)return res.json({customRequest:requestFields(same)});
    if(same || !db.prepare('INSERT OR IGNORE INTO design_requests VALUES (?,?)').run(form.id,JSON.stringify(record)).changes)
      return fail(res,409,'A matching request already exists. Check My Custom Requests.');
    db.exec('COMMIT');
    return res.status(201).json({customRequest:requestFields(record)});
  }finally{if(db.isTransaction)db.exec('ROLLBACK')}
});

const change=z.union([
  z.object({status:z.literal('Cancelled')}).strict(),
  z.object({eventDate:z.string().date(),timeSlot:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    notes:z.string().trim().max(1000)}).strict()
]);
router.patch('/bookings/:id',blockSubmissions,(req,res)=>{
  if(!env.allowDemo)return fail(res,503,'Booking changes are unavailable.');
  const parsed=change.safeParse(req.body);
  if(!parsed.success)return fail(res,400,'Check the requested date, time and notes.');
  const db=market();
  db.exec('BEGIN IMMEDIATE');
  try{
    const row=db.prepare('SELECT data FROM appointments WHERE id=? AND shopper=?').get(req.params.id,req.shopper.id);
    if(!row)return fail(res,404,'Booking not found.');
    const original=parse(row);
    if(original.status!=='Pending'||Date.parse(original.eventDate+'T'+original.timeSlot+':00+05:30')<=Date.now())
      return fail(res,409,'Only upcoming pending requests can be changed.');
    const next={...original,...parsed.data};
    if(next.status!=='Cancelled' && (!services().some(s=>s.id===next.serviceId && s.isActive)||unavailable(db,next)))
      return fail(res,409,'Choose another future appointment.');
    if(!db.prepare('UPDATE OR IGNORE appointments SET data=? WHERE id=? AND shopper=?')
      .run(JSON.stringify(next),req.params.id,req.shopper.id).changes)return fail(res,409,'Conflicting appointment.');
    db.exec('COMMIT');
    return res.json({booking:bookingFields(next)});
  }finally{if(db.isTransaction)db.exec('ROLLBACK')}
});
export default router;

export {design,change,requestFields,bookingFields};
