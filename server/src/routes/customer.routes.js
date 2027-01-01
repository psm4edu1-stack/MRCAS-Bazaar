import {installGoogle,googleEnabled} from './googleCustomer.js';
import {mobileKey,contactEmail,publicShopper} from '../store/shopperIdentity.js';
import {pool,transaction} from '../store/postgres.js';
import {bindPhone,challenges,mobile,smsProvider} from './phoneOtp.js';
import {cloudCustomer,cloudSnapshot} from './cloudCustomer.js';
import accountRoutes from './account.routes.js';
import { unavailable } from '../store/slots.js';
import { serviceAddress } from '../store/serviceAddress.js';
import { isDeepStrictEqual } from 'node:util';
import { Router } from 'express';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { market, services } from '../store/market.js';
import { catalogue } from '../store/catalogue.js';
import { submissionLimiter } from '../middleware/rateLimiter.js';
import { blockSubmissions, isSubmissionsDisabled } from '../middleware/previewGuard.js';

const router = Router();
const lifetime = 7*86400000;
const cookie = env.isProduction ? '__Host-mrcas' : env.isolatedDev ? 'mrcas_isolated' : 'mrcas_local';
const flags = {httpOnly:true,sameSite:'lax',secure:env.isProduction,path:'/'};
const digest = value => createHash('sha256').update(value).digest('hex');
const run = handler => (req,res,next) => Promise.resolve(handler(req,res)).catch(next);
const reject = (res,message,status=400) => res.status(status).json({message});
const normalizeIndianPhone = raw => {
  const digits = String(raw || '').replace(/[\s-]/g, '').replace(/^\+91/, '');
  return /^[6-9]\d{9}$/.test(digits) ? { digits, e164: '+91' + digits, key: mobileKey(digits) } : null;
};
const emailCredentials = z.object({
  email:z.string().trim().toLowerCase().max(254).email().refine(contactEmail),
  password:z.string().min(12).max(128),
}).strict();
const mobileLoginCredentials = z.object({
  phone:z.string().trim().min(10).max(18),
  password:z.string().min(12).max(128),
}).strict();
const mobileRegisterCredentials = z.object({
  fullName:z.string().trim().min(2).max(100),
  phone:z.string().trim().min(10).max(18),
  password:z.string().min(12).max(128),
  confirmPassword:z.string().min(12).max(128),
  consent:z.literal(true),
}).strict().refine(d => d.password === d.confirmPassword, { message: 'Passwords do not match.' });
const derive = promisify(scrypt);
const authLimit = rateLimit({windowMs:15*60*1000,limit:20,skipSuccessfulRequests:true,
  message:{message:'Too many attempts. Try again in 15 minutes.'}});

export function shopperSession(req,res,next){
  res.set('Cache-Control','private, no-store');
  // Only same-origin requests or origins approved by the API's CORS middleware may mutate.
  if (req.method !== 'GET' && ((!req.is('application/json') && !(req.baseUrl==='/api/v1/photos' && req.method==='POST' && req.is('multipart/form-data'))) || req.get('X-MRCAS') !== 'shop'))
    return reject(res,'Unsupported request.',403);
  const raw = (req.headers.cookie || '').split(/;\s*/).find(v=>v.startsWith(cookie+'='));
  if (raw) {
    req.sessionDigest=digest(raw.slice(cookie.length+1));
    if(pool)return pool.query('SELECT id,email FROM bazaar.shoppers JOIN bazaar.sessions ON shopper=id WHERE digest=$1 AND expires>$2',[req.sessionDigest,Date.now()])
      .then(({rows})=>{req.shopper=rows[0];next()},next);
    req.shopper=market().prepare('SELECT id,email FROM shoppers JOIN sessions ON shopper=id WHERE digest=? AND expires>?')
      .get(req.sessionDigest,Date.now());
  }
  next();
}
router.use(shopperSession);

function snapshot(user) {
  if (!user) return {user:null,cart:[],wishlist:[],bookings:[]};
  const db=market();
  const profile=db.prepare('SELECT name,phone FROM shopper_profiles WHERE shopper=?').get(user.id);
  return {user:publicShopper(user,profile),
    cart:db.prepare('SELECT id AS cartKey,product AS productId,qty,options FROM cart_lines WHERE shopper=?').all(user.id)
      .map(({options,...line})=>({...line,...JSON.parse(options)})),
    wishlist:db.prepare('SELECT product FROM wishes WHERE shopper=?').all(user.id).map(row=>row.product),
    bookings:db.prepare('SELECT data FROM appointments WHERE shopper=? ORDER BY rowid DESC').all(user.id)
      .map(row=>JSON.parse(row.data)),
  };
}
const registrationClosed=()=>env.isProduction && (!isSubmissionsDisabled() ||
  !(pool && process.env.BAZAAR_SITE==='client' && process.env.CUSTOMER_REGISTRATION_APPROVED==='true' &&
    env.isSupabaseConfigured && !env.vpsPeer && env.corsOrigins.includes('https://mrcasbazaar.com')));
const provider=!env.isProduction&&pool&&!registrationClosed()&&smsProvider(env);
const codes=provider&&challenges(provider);
const tickets=new Map();
router.get('/session',run(async(req,res)=>{
  const account=pool&&req.shopper?await cloudSnapshot(req.shopper):snapshot(req.shopper);
  if(pool&&account.user?.phone){
    const {rows:[schema]}=await pool.query("SELECT to_regclass('bazaar.phone_identities') AS phones");
    if(schema?.phones){
      const verified=await pool.query('SELECT shopper FROM bazaar.phone_identities WHERE shopper=$1 AND phone=$2',
        [req.shopper.id,account.user.phone]);
      account.user.phoneVerified=verified.rows.length===1;
    }
  }
  if(req.shopper&&googleEnabled()){
    const linked=await pool.query('SELECT subject FROM bazaar.google_identities WHERE shopper=$1',[req.shopper.id]);
    account.user.googleLinked=Boolean(linked.rows.length);
    account.user.canLinkGoogle=!account.user.googleLinked;
  }
  res.json({
    ...account,
    googleEnabled:googleEnabled(), otpEnabled: Boolean(codes),
    ...(registrationClosed()?{registrationClosed:true}:{}),
  });
}));
router.post(['/otp/request','/otp/verify','/otp/complete','/recovery/otp'], authLimit,
  rateLimit({windowMs:900000,limit:18,message:{message:'Please try again later.'}}),run(async(req,res)=>{
  if(!codes||req.path==='/recovery/otp'){
  return reject(res, 'This method is unavailable.', 503);
  }
  const phone=mobile(req.body?.phone);
  const fail=()=>reject(res,'Verification unavailable or expired. Please try again.',400);
  if(!phone)return fail();
  try {
    if(req.path==='/otp/request'){
      if(!await codes.request(phone))return fail();
      return res.json({sent:true});
    }
    for(const [key,t] of tickets)if(t.expires<=Date.now())tickets.delete(key);
    let subject,proof,name,verifiedHash;
    if(req.path==='/otp/verify'){
      const code=req.body.code;
      if(typeof code!=='string'||!(subject=await codes.verify(phone,code)))return fail();
      const email=mobileKey(phone);
      const {rows}=await pool.query('SELECT id, EXISTS(SELECT FROM bazaar.phone_identities WHERE shopper=id AND phone=$2 AND subject=$3) AS linked FROM bazaar.shoppers WHERE email=$1',[email,phone,subject]);
      if(!rows[0]?.linked){
        if(tickets.size>=2000)return fail();
        const ticket=randomBytes(32).toString('hex');
        tickets.set(digest(ticket),{phone,subject,prior:rows[0]?.id,expires:Date.now()+300000});
        return res.json({ticket,step:rows.length?'link':'profile'});
      }
    }else{
      const key=digest(String(req.body.ticket||''));
      const t=tickets.get(key);
      tickets.delete(key);
      if(!t||t.phone!==phone)return fail();
      subject=t.subject;
      if(t.prior){
        const password=req.body.password;
        if(typeof password!=='string'||password.length>128||hashing>=2)return fail();
        const {rows:[row]}=await pool.query('SELECT salt,password_hash FROM bazaar.shoppers WHERE id=$1',[t.prior]);
        hashing++;
        try {
          const hash=await derive(password,row.salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
          if(!timingSafeEqual(hash,Buffer.from(row.password_hash,'hex')))return fail();
          proof=t.prior;
          verifiedHash=row.password_hash;
        } finally {hashing--}
      }else{
        name=z.string().trim().min(2).max(100).parse(req.body.name);
        if(req.body.consent!==true)return fail();
      }
    }
    const token=randomBytes(32).toString('hex');
    const user=await transaction(async c=>{
      if(proof){
        const locked=await c.query('SELECT id FROM bazaar.shoppers WHERE id=$1 AND password_hash=$2 FOR UPDATE',[proof,verifiedHash]);
        if(!locked.rows.length)throw Error('Credentials changed');
      }
      const account=await bindPhone(c,phone,subject,proof,name);
      if(!account)throw Error('Identity conflict');
      await c.query('DELETE FROM bazaar.sessions WHERE digest=$1 OR expires<=$2',[req.sessionDigest||'',Date.now()]);
      await c.query('INSERT INTO bazaar.sessions VALUES($1,$2,$3)',[digest(token),account.id,Date.now()+lifetime]);
      return account;
    });
    const snapshot=await cloudSnapshot(user);
    return res.cookie(cookie,token,{...flags,maxAge:lifetime}).json(snapshot);
  }catch{return fail()}
}));
let hashing=0;
async function hashPassword(password,salt){
  if(hashing>=2)throw Error('Busy');
  hashing++;
  try{return await derive(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024})}
  finally{hashing--}
}
installGoogle(router,{limit:rateLimit({windowMs:900000,limit:30}),closed:registrationClosed,
  cookie,flags,digest,lifetime,hashPassword});
const identityLimit=rateLimit({windowMs:900000,limit:12,skipSuccessfulRequests:true,
  keyGenerator:req=>digest(normalizeIndianPhone(req.body?.phone)?.key||String(req.body?.email||'').trim().toLowerCase()),
  message:{message:'Please retry later.'}});

router.post(['/register','/login'],authLimit,identityLimit,run(async(req,res)=>{
  const register=req.path.toLowerCase().replace(/\/$/,'')==='/register';
  if(register&&registrationClosed())return reject(res,'Registration is currently closed.',503);
  const usingMobile = req.body && typeof req.body === 'object' && 'phone' in req.body && !('email' in req.body);
  if(register&&env.isProduction&&!usingMobile)return reject(res,'Use your mobile number.');
  let email, password, fullName, mobileDigits;
  if (usingMobile) {
    const parsed = (register ? mobileRegisterCredentials : mobileLoginCredentials).safeParse(req.body);
    if (!parsed.success) {
      return reject(res, register
        ? 'Enter your full name, valid 10-digit Indian mobile number (+91), matching passwords (12–128 chars), and accept the policy consent.'
        : 'Enter a valid 10-digit Indian mobile number (+91) and password (12–128 chars).');
    }
    const normalized = normalizeIndianPhone(parsed.data.phone);
    if (!normalized) return reject(res, 'Enter a valid 10-digit Indian mobile number starting with 6–9.');
    email = normalized.key;
    mobileDigits = normalized.digits;
    password = parsed.data.password;
    fullName = parsed.data.fullName;
  } else {
    const input=emailCredentials.safeParse(req.body);
    if (!input.success) return reject(res,'Enter a valid email and a password of 12 to 128 characters.');
    ({email,password}=input.data);
  }
  if (hashing>=2) return reject(res,'Sign-in is busy. Try again shortly.',503);
  const db=pool||market();
  const found=pool?(await pool.query('SELECT * FROM bazaar.shoppers WHERE email=$1',[email])).rows[0]:db.prepare('SELECT * FROM shoppers WHERE email=?').get(email);
  const salt=found?.salt || randomBytes(24).toString('hex');
  if(hashing>=2)return reject(res,'Please retry later.',503);
  const hash=await hashPassword(password,salt);
  const id=found?.id || randomUUID();
  if(pool){
    if(!register && (!found || !timingSafeEqual(hash,Buffer.from(found.password_hash,'hex'))))
      return reject(res,usingMobile?'Incorrect mobile number or password.':'Incorrect email or password.',401);
    const token=randomBytes(32).toString('hex');
    const saved=await transaction(async c=>{
      const row=register?await c.query('INSERT INTO bazaar.shoppers VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id',[id,email,salt,hash.toString('hex')]):
        await c.query('SELECT id FROM bazaar.shoppers WHERE id=$1 AND password_hash=$2 FOR UPDATE',[id,found.password_hash]);
      if(!row.rows.length)return false;
      if(register && usingMobile && fullName && mobileDigits){
        await c.query('INSERT INTO bazaar.shopper_profiles(shopper,name,phone) VALUES($1,$2,$3) ON CONFLICT(shopper) DO UPDATE SET name=$2,phone=$3',[id,fullName,mobileDigits]);
      }
      await c.query('DELETE FROM bazaar.sessions WHERE digest=$1 OR expires<=$2',[req.sessionDigest||'',Date.now()]);
      await c.query('INSERT INTO bazaar.sessions VALUES($1,$2,$3)',[digest(token),id,Date.now()+lifetime]);
      return true;
    });
    if(!saved)return reject(res,usingMobile?'This mobile number is already registered or sign-in failed.':'Please sign in again.',register?409:401);
    return res.cookie(cookie,token,{...flags,maxAge:lifetime}).json(await cloudSnapshot({id,email}));
  }
  if (register) {
    if (!db.prepare('INSERT OR IGNORE INTO shoppers VALUES (?,?,?,?)').run(id,email,salt,hash.toString('hex')).changes)
      return reject(res,usingMobile?'This mobile number is already registered. Try signing in.':'Unable to register this address. Try signing in.',409);
    if (usingMobile && fullName && mobileDigits) {
      db.prepare('INSERT INTO shopper_profiles(shopper,name,phone) VALUES (?,?,?) ON CONFLICT(shopper) DO UPDATE SET name=excluded.name, phone=excluded.phone')
        .run(id,fullName,mobileDigits);
    }
  } else if (!found || !db.prepare('SELECT 1 FROM shoppers WHERE id=? AND password_hash=?').get(id,found.password_hash) || !timingSafeEqual(hash,Buffer.from(found.password_hash,'hex'))) {
    return reject(res,usingMobile?'Incorrect mobile number or password.':'Incorrect email or password.',401);
  }
  const token=randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE digest=? OR expires<=?').run(req.sessionDigest || '',Date.now());
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token),id,Date.now()+lifetime);
  res.cookie(cookie,token,{...flags,maxAge:lifetime}).json(snapshot({id,email}));
}));
router.post('/logout',run(async(req,res)=>{
  if(pool)await pool.query('DELETE FROM bazaar.sessions WHERE digest=$1',[req.sessionDigest||'']);else
  market().prepare('DELETE FROM sessions WHERE digest=?').run(req.sessionDigest || '');
  res.clearCookie(cookie,flags).json(snapshot(null));
}));

const bookingInput=z.object({
  id:z.string().uuid(),serviceId:z.string().uuid(),customerName:z.string().trim().min(2).max(100),
  phone:z.string().trim().regex(/^(?:\+91)?[6-9]\d{9}$/),email:z.string().trim().email().max(254).optional(),
  serviceAddress,
  eventDate:z.string().date(),timeSlot:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  notes:z.string().trim().max(1000).default(''),
}).strict();
// Explicit opt-in. The disable switches, approved delivery draft and least-privilege
// roles still gate every write; COD_CHECKOUT_ENABLED stays unset until recovery approval.
const codConfig = process.env.COD_CHECKOUT_ENABLED === 'true' && pool
  ? { enabled:true, db:pool, cancelStages:process.env.ALLOW_COD_CANCELLATION==='true'
      ? (process.env.CUSTOMER_CANCELLATION_STAGES||'').split(',').map(s=>s.trim()).filter(Boolean):[] }
  : null;
if(pool)router.use(cloudCustomer(()=>({bookingInput,item}),codConfig));
router.post('/bookings',blockSubmissions,submissionLimiter,(req,res)=>{
  if (!req.shopper) return reject(res,'Sign in before requesting an appointment.',401);
  const parsed=bookingInput.safeParse(req.body);
  if (!parsed.success) return reject(res,'Check your name, mobile number, address, date and time.');
  const {id,phone,...form}=parsed.data;
  const db=market();
  const service=services().find(s=>s.id===form.serviceId && s.isActive);
  if (!service) return reject(res,'That service is unavailable.',409);
  if (Date.parse(form.eventDate+'T'+form.timeSlot+':00+05:30')<=Date.now())
    return reject(res,'Choose a future date and time in India.');
  if (db.prepare('SELECT id FROM unavailable_dates WHERE date=?').get(form.eventDate))
    return reject(res,'That date is unavailable. Choose another day.',409);
  const booking={...form,id,durationMinutes:service.durationMinutes??null,startingPrice:service.startingPrice??null,serviceName:service.name,whatsappNumber:phone.slice(-10),
    bookingNumber:'MB-'+id.toUpperCase(),peopleCount:1,venueType:'Service address',
    status:'Pending',createdAt:new Date().toISOString()};
  db.exec('BEGIN IMMEDIATE');
  try {
  if (unavailable(db,booking)) return reject(res,'This appointment is unavailable.',409);
  if(db.prepare(`SELECT 1 FROM appointments WHERE shopper=? AND service=? AND id<>?
      AND json_extract(data,'$.eventDate')=? AND json_extract(data,'$.timeSlot')=?
      AND json_extract(data,'$.status')<>'Cancelled'`).get(req.shopper.id,service.id,id,form.eventDate,form.timeSlot))
    return reject(res,'You already requested this appointment.',409);
  const saved=db.prepare('INSERT OR IGNORE INTO appointments VALUES (?,?,?,?)')
    .run(id,req.shopper.id,service.id,JSON.stringify(booking));
  if (!saved.changes) {
    const prior=db.prepare('SELECT data FROM appointments WHERE id=? AND shopper=?').get(id,req.shopper.id);
    const original=prior && JSON.parse(prior.data);
    if (!original || Object.keys(booking).some(k=>k!=='createdAt' && k!=='status' && !isDeepStrictEqual(original[k],booking[k])))
      return reject(res,'That request already exists. Please check before submitting again.',409);
  }
  db.exec('COMMIT');
  res.status(saved.changes ? 201 : 200).json({booking:{bookingNumber:booking.bookingNumber,serviceAddress:booking.serviceAddress}});
  } finally { if(db.isTransaction)db.exec('ROLLBACK'); }
});

router.use((req,res,next)=>req.shopper ? next() : reject(res,'Sign in to access saved items.',401));
// The local non-PostgreSQL account has no verified-purchase ledger.
if(!pool)router.get('/reviews',(req,res)=>res.json({enabled:false,items:false}));
router.use(accountRoutes);
router.post('/profile',(req,res)=>{
  const profile=z.object({
    name:z.string().trim().min(2).max(100),
    phone:z.string().trim().regex(/^[6-9][0-9]{9}$/),
  }).strict().safeParse(req.body);
  if (!profile.success) return reject(res,'Enter a name and a valid 10-digit Indian mobile number.');
  market().prepare(`INSERT INTO shopper_profiles(shopper,name,phone) VALUES (?,?,?)
    ON CONFLICT(shopper) DO UPDATE SET name=excluded.name, phone=excluded.phone`)
    .run(req.shopper.id,profile.data.name,profile.data.phone);
  res.json(snapshot(req.shopper));
});

const item=z.object({productId:z.string().min(1).max(128),qty:z.number().int().min(1).max(50).default(1),
  selectedSize:z.string().max(80).default(''),selectedColour:z.string().max(80).default(''),
  personalisationNote:z.string().max(240).default('')}).strict();

router.post(['/cart','/wishlist','/quantity','/move'],run(async(req,res)=>{
  const parsed=(req.path==='/quantity' ? z.object({cartKey:z.string().uuid(),qty:z.number().int().min(1).max(50)}).strict() : item).safeParse(req.body);
  if (!parsed.success) return reject(res,'Check product and quantity (1-50).');
  const db=market(), owner=req.shopper.id;
  const {products}=await catalogue(true);
  const {cartKey,qty,selectedSize,selectedColour,personalisationNote}=parsed.data;
  if (!db.prepare('SELECT 1 FROM sessions WHERE shopper=? AND digest=? AND expires>?').get(owner,req.sessionDigest,Date.now()))
    return reject(res,'Please sign in again.',401);
  const current=cartKey && db.prepare('SELECT * FROM cart_lines WHERE id=? AND shopper=?').get(cartKey,owner);
  const product=products.find(p=>p.id===(current?.product || parsed.data.productId) && p.status==='active');
  if (!product || product.type!=='ready' || personalisationNote) return reject(res,'Product unavailable.',404);
  if (req.path==='/wishlist') {
    db.prepare('INSERT OR IGNORE INTO wishes VALUES (?,?)').run(owner,product.id);
  } else {
    if (!cartKey && ((selectedSize && !product.sizes?.includes(selectedSize)) ||
      (selectedColour && !product.colours?.includes(selectedColour)))) return reject(res,'Invalid product option.');
    const options=current?.options || JSON.stringify({selectedSize,selectedColour,personalisationNote});
    db.exec('BEGIN IMMEDIATE');
    try {
      const lines=db.prepare('SELECT * FROM cart_lines WHERE shopper=? AND product=?').all(owner,product.id);
      const line=lines.find(l=>l.options===options);
      const next=qty+(cartKey ? 0 : line?.qty || 0);
      const total=lines.reduce((n,l)=>n+l.qty,0)-(line?.qty || 0)+next;
      if (next>50 || (product.type==='ready' && !(total<=Number(product.stockQty))))
        return reject(res,'That quantity is unavailable.',409);
      if (req.path==='/move' && !db.prepare('DELETE FROM wishes WHERE shopper=? AND product=?').run(owner,product.id).changes)
        return reject(res,'Item is no longer saved.',409);
      db.prepare('INSERT INTO cart_lines VALUES (?,?,?,?,?) ON CONFLICT(shopper,product,options) DO UPDATE SET qty=excluded.qty')
      .run(owner,line?.id || randomUUID(),product.id,options,next);
      db.exec('COMMIT');
    } finally { if (db.isTransaction) db.exec('ROLLBACK'); }
  }
  res.json(snapshot(req.shopper));
}));
router.delete('/cart/:key',(req,res)=>{
  market().prepare('DELETE FROM cart_lines WHERE shopper=? AND id=?').run(req.shopper.id,req.params.key);
  res.json(snapshot(req.shopper));
});
router.delete('/cart',(req,res)=>{
  market().prepare('DELETE FROM cart_lines WHERE shopper=?').run(req.shopper.id);
  res.json(snapshot(req.shopper));
});
router.delete('/wishlist/:id',(req,res)=>{
  market().prepare('DELETE FROM wishes WHERE shopper=? AND product=?').run(req.shopper.id,req.params.id);
  res.json(snapshot(req.shopper));
});
export default router;
