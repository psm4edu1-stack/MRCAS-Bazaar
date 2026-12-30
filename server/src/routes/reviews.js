import {z} from 'zod';
import {pool,transaction} from '../store/postgres.js';
import {submissionLimiter} from '../middleware/rateLimiter.js';
import {blockSubmissions} from '../middleware/previewGuard.js';

const product=z.string().trim().min(1).max(120);
const input=z.object({
  product,rating:z.number().int().min(1).max(5),
  body:z.string().trim().max(1000).refine(s=>!/@|(?:\d[\s().+-]*){7}|https?:|[<>]/i.test(s)).default('')
}).strict();
const moderation=z.object({
  status:z.enum(['hidden','published']),version:z.number().int().positive(),
  reason:z.string().trim().min(3).max(300)
}).strict();
const enabled=()=>pool && process.env.PRODUCT_REVIEWS_ENABLED==='true';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
function parse(schema,value){
  const result=schema.safeParse(value);
  if(!result.success)fail(400,'Check your input. Omit contact information and links.');
  return result.data;
}
export function ownedReviews(db,owner,method,data){
  if(!owner)fail(401,'Sign in first.');
  return transaction(async c=>{
    await c.query("SELECT set_config('bazaar.reviewer',$1,true)",[owner]);
    if(method==='GET')return (await c.query(
      'SELECT e.product,e.name,r.id,r.rating,r.body,r.status FROM bazaar.eligible_reviews e LEFT JOIN bazaar.product_reviews r USING(shopper,product) ORDER BY e.name')).rows;
    const item=method==='DELETE'?parse(z.object({product}).strict(),data):parse(input,data);
    const args=[item.product,owner];
    const sql={
      DELETE:'DELETE FROM bazaar.product_reviews WHERE product=$1 AND shopper=$2',
      POST:'INSERT INTO bazaar.product_reviews(product,shopper,rating,body) SELECT $1,$2,$3,$4 WHERE EXISTS(SELECT FROM bazaar.eligible_reviews WHERE product=$1)',
      PATCH:'UPDATE bazaar.product_reviews SET rating=$3,body=$4 WHERE product=$1 AND shopper=$2'
    }[method];
    if(method!=='DELETE')args.push(item.rating,item.body);
    if(!(await c.query(sql,args)).rowCount)fail(403,'No eligible purchase or review.');
    return [];
  },db);
}
export async function moderate(db,actor,id,data){
  if(!actor)fail(403,'Administrator required.');
  const {status,version,reason}=parse(moderation,data);
  const result=await db.query('SELECT bazaar.moderate_review($1,$2,$3,$4,$5) AS ok',
    [parse(z.string().uuid(),id),version,actor,status,reason]);
  if(!result.rows[0].ok)fail(409,'Review changed. Reload before moderating.');
}
export async function summary(req,res,next){
  if(!enabled())return next();
  try{
    req.ratings=(await pool.query('SELECT product,round(avg(rating),1)::float AS average,count(*)::int AS count FROM bazaar.published_reviews GROUP BY product')).rows;
    next();
  }catch(e){next(e)}
}
export async function published(req,res){
  if(!enabled())return res.json({enabled:false});
  const {id,stars,sort,page}=parse(z.object({id:product,stars:z.coerce.number().int().min(0).max(5).default(0),
    sort:z.enum(['latest','highest','lowest']).default('latest'),page:z.coerce.number().int().min(0).max(10000).default(0)}).strict(),req.query);
  const order={latest:'updated DESC',highest:'rating DESC,updated DESC',lowest:'rating,updated DESC'}[sort];
  const counts=Array(5).fill(0);
  for(const row of (await pool.query('SELECT rating,count(*)::int AS n FROM bazaar.published_reviews WHERE product=$1 GROUP BY rating',[id])).rows)
    counts[row.rating-1]=row.n;
  const {rows}=await pool.query('SELECT rating,body,updated FROM bazaar.published_reviews WHERE product=$1 AND ($2::int=0 OR rating=$2) ORDER BY '+order+',body LIMIT 10 OFFSET $3',[id,stars,page*10]);
  res.json({enabled:true,counts,rows});
}
function gate(req,res,next){
  if(!enabled())return res.status(503).json({message:'Reviews unavailable.'});
  next();
}
export function customerReviews(r,handler){
  const run=handler(async(req,res)=>res.json({items:await ownedReviews(pool,req.shopper.id,req.method,req.body)}));
  r.get('/reviews',gate,run);
  for(const verb of ['post','patch','delete'])r[verb]('/reviews',blockSubmissions,submissionLimiter,gate,run);
}
export function adminReviews(r,allowed,handler){
  r.get('/reviews',allowed,gate,handler(async(req,res)=>{
    res.set('Cache-Control','no-store').json({reviews:(await pool.query('SELECT * FROM bazaar.moderation_queue ORDER BY updated DESC')).rows});
  }));
  r.patch('/reviews/:id',allowed,blockSubmissions,submissionLimiter,gate,handler(async(req,res)=>{
    if(!req.is('application/json'))fail(403,'JSON required.');
    await moderate(pool,req.admin.id,req.params.id,req.body);
    res.json({success:true});
  }));
}
