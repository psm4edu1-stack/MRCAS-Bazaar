import {Router} from 'express';
import {randomUUID} from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import {pool,transaction} from '../store/postgres.js';
import {supabaseAdmin} from '../config/supabase.js';
import {shopperSession} from './customer.routes.js';
import {authenticateAdmin} from '../middleware/authenticate.js';
import {requireRole} from '../middleware/authorize.js';
import {PERMISSIONS} from '../config/roles.js';
import {blockSubmissions, isSubmissionsDisabled} from '../middleware/previewGuard.js';
import {submissionLimiter} from '../middleware/rateLimiter.js';

// Bind reads, uploads and orphan cleanup to one existing private bucket.
// Never fall back to the public catalogue or site assets.
const bucket='custom-references';
const limit=5*1024*1024;
const formats=new Map([['image/jpeg','jpeg'],['image/png','png'],['image/webp','webp']]);
const receive=multer({storage:multer.memoryStorage(),limits:{fileSize:limit+1,files:1,fields:0,parts:2}}).single('photo');
const unavailable=res=>res.status(503).json({message:'Private photograph storage is unavailable.'});
const missing=res=>res.status(404).json({message:'No reference photograph available.'});
const handle=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(()=>unavailable(res));
const objectPath=id=>id+'.webp'; // Server-generated UUID only. Never store the supplied filename.

export async function normalisePhoto(file){
  if(!file?.buffer?.length || file.buffer.length>limit || !formats.has(file.mimetype))throw Error('Invalid file');
  const image=sharp(file.buffer,{limitInputPixels:25_000_000,failOn:'warning'});
  const meta=await image.metadata();
  if(meta.format!==formats.get(file.mimetype) || (meta.pages||1)!==1)throw Error('Invalid image');
  // Decode and re-encode a static raster. No original bytes, metadata or location tags survive.
  const clean=await image.rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true})
    .webp({quality:84}).toBuffer();
  if(clean.length>limit)throw Error('Image too large');
  return clean;
}

async function privateBucket(storage){
  const {data,error}=await storage.getBucket(bucket);
  if(error || data?.public!==false || data.id!==bucket ||
    data.file_size_limit!==limit || !Array.isArray(data.allowed_mime_types) ||
    data.allowed_mime_types.length!==1 || data.allowed_mime_types[0]!=='image/webp'){
    throw Error('Restricted private WebP bucket required');
  }
  return storage.from(bucket);
}

// The queue survives a crash between storage upload and the transactional association.
// Failed deletion stays queued. Re-running a batch is safe.
export async function cleanupPhotos(db,objects){
  const {rows}=await db.query(`UPDATE bazaar.reference_photos SET state='retired'
    WHERE id IN (SELECT id FROM bazaar.reference_photos
      WHERE state='retired' OR request_id IS NULL OR (state='pending' AND created_at<now()-interval '1 hour')
      ORDER BY created_at LIMIT 50 FOR UPDATE SKIP LOCKED) RETURNING id`);
  if(!rows.length)return;
  const ids=rows.map(row=>row.id);
  const {error}=await objects.remove(ids.map(objectPath));
  if(error)throw Error('Cleanup pending');
  await db.query("DELETE FROM bazaar.reference_photos WHERE state='retired' AND id=ANY($1::uuid[])",[ids]);
}

async function associate(db,design,owner,id){
  return transaction(async tx=>{
    const current=await tx.query('SELECT id FROM bazaar.design_requests WHERE id=$1 AND shopper=$2 FOR UPDATE',[design,owner]);
    if(!current.rowCount)throw Error('Missing request');
    await tx.query("UPDATE bazaar.reference_photos SET state='retired' WHERE request_id=$1 AND state='ready'",[design]);
    const updated=await tx.query("UPDATE bazaar.reference_photos SET state='ready' WHERE id=$1 AND request_id=$2 AND state='pending'",[id,design]);
    if(!updated.rowCount)throw Error('Upload expired');
  },db);
}

export function photoRouter(db,storage){
  const router=Router();
  router.use((req,res,next)=>{res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});next()});
  const lookup=admin=>handle(async(req,res,next)=>{
    if(!db || !storage)return unavailable(res);
    const ref=req.params.reference;
    if(!/^CR-[a-f0-9-]{36}$/i.test(ref))return missing(res);
    const {rows}=await db.query(`SELECT id FROM bazaar.design_requests WHERE data->>'requestNumber'=$1
      AND shopper IS NOT NULL${admin?'':' AND shopper=$2'}`,admin?[ref]:[ref,req.shopper.id]);
    if(rows.length!==1)return missing(res);
    req.designId=rows[0].id;
    req.objects=await privateBucket(storage);
    next();
  });
  const view=handle(async(req,res)=>{
    const {rows}=await db.query("SELECT id FROM bazaar.reference_photos WHERE request_id=$1 AND state='ready'",[req.designId]);
    if(!rows.length)return missing(res);
    const {data,error}=await req.objects.download(objectPath(rows[0].id));
    if(error || !data)return unavailable(res);
    res.type('image/webp').send(Buffer.from(await data.arrayBuffer()));
  });
  router.get('/admin/:reference',authenticateAdmin,requireRole(...PERMISSIONS.MANAGE_CUSTOM_REQUESTS),lookup(true),view);
  router.use(shopperSession,(req,res,next)=>req.shopper?next():res.status(401).json({message:'Please sign in.'}));
  router.get('/enabled',handle(async(req,res)=>{
    if(!db || !storage || isSubmissionsDisabled())return res.json({enabled:false});
    await privateBucket(storage);
    res.json({enabled:true});
  }));
  router.get('/:reference',lookup(false),view);
  router.post('/:reference',blockSubmissions,submissionLimiter,lookup(false),(req,res,next)=>{
    receive(req,res,err=>{
      if(err || req.file?.size>limit)return res.status(400).json({message:'Select one photograph up to 5 MB.'});
      next();
    });
  },handle(async(req,res)=>{
    const clean=await normalisePhoto(req.file).catch(()=>null);
    if(!clean)return res.status(400).json({message:'Select a valid JPEG, PNG or WebP photograph up to 5 MB and 25 megapixels.'});
    const id=randomUUID();
    await db.query("INSERT INTO bazaar.reference_photos(id,request_id,state) VALUES ($1,$2,'pending')",[id,req.designId]);
    const {error}=await req.objects.upload(objectPath(id),clean,{contentType:'image/webp',upsert:false,cacheControl:'0'});
    if(error)return unavailable(res);
    await associate(db,req.designId,req.shopper.id,id);
    await cleanupPhotos(db,req.objects).catch(()=>{}); // Retried by the scheduled worker.
    res.status(201).json({saved:true});
  }));
  router.delete('/:reference',blockSubmissions,submissionLimiter,lookup(false),handle(async(req,res)=>{
    await db.query("UPDATE bazaar.reference_photos SET state='retired' WHERE request_id=$1 AND state='ready'",[req.designId]);
    await cleanupPhotos(db,req.objects);
    res.sendStatus(204);
  }));
  return router;
}

const enabled=process.env.PRIVATE_PHOTOS_ENABLED==='true' && pool && supabaseAdmin;
if(enabled)setInterval(async()=>{
  if(isSubmissionsDisabled())return;
  try{await cleanupPhotos(pool,await privateBucket(supabaseAdmin.storage))}
  catch{console.warn('Reference photo cleanup requires retry.')}
},15*60*1000).unref();
export default photoRouter(enabled?pool:null,enabled?supabaseAdmin.storage:null);
