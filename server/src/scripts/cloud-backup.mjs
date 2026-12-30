// Run only in a private snapshot directory created by backup.py.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
process.argv.push('--marketplace');
const {supabaseAdmin:db}=await import('../config/supabase.js');
const {env}=await import('../config/env.js');
const root=process.argv[2];
assert(/^server\/data\/stage9\/\d{8}T\d{6}Z$/.test(root)&&fs.existsSync(root+'/local.json')&&env.localMarket&&!env.isProduction);
const prior=JSON.parse(fs.readFileSync('server/data/catalogue-backups/2026-12-27T02-14-02-636Z/stage8-after.json'));
assert(prior.product_media.filter(m=>m.storage_path).every(m=>new URL(m.media_url).origin===env.SUPABASE_URL));
const sha=b=>createHash('sha256').update(b).digest('hex');
const path=root+'/cloud-'+Date.now();
fs.mkdirSync(path,{mode:0o700});
const hashes={},summary={};
function save(name,data){
 const b=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data));
 fs.writeFileSync(path+'/'+name,b,{flag:'wx',mode:0o600});
 assert(sha(fs.readFileSync(path+'/'+name))===sha(b));hashes[name]=sha(b);
}
async function get(q){const {error,data}=await q;if(error)throw Error('read failed');return data}
const names=[...fs.readFileSync('supabase/migrations/001_initial_schema.sql','utf8').matchAll(/create table if not exists public\.(\w+)/gi)].map(x=>x[1]);
async function rows(t){
 const out=[];
 for(;;){
 const {data,count,error}=await db.from(t).select('*',{count:'exact'}).range(out.length,out.length+499);
 assert(!error&&count!==null);out.push(...data);
 if(out.length===count)return out.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 assert(data.length&&out.length<count);
 }}
async function attempt(k,fn){try{summary[k]=await fn()}catch{summary[k]='unverified'}}
for(const t of names)await attempt(t,async()=>{
 const a=await rows(t);save(t+'.json',a);assert(JSON.stringify(a)===JSON.stringify(await rows(t)));
 if(prior[t])assert(JSON.stringify(a)===JSON.stringify(prior[t].sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y)))));
 return a.length;
});
await attempt('auth',async()=>{
 const ids=[];
 for(let page=1;;page++){
 const {users}=await get(db.auth.admin.listUsers({page,perPage:100}));
 ids.push(...users.map(({id,email,email_confirmed_at})=>({id,email,email_confirmed_at})));
 if(users.length<100)break;
 }save('identities.json',ids);return ids.length});
await attempt('settings',async()=>{
 const r=await fetch(env.SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY}});assert(r.ok);save('settings.json',await r.json());return 'public only'});
await attempt('objects',async()=>{
 const buckets=await get(db.storage.listBuckets());save('buckets.json',buckets);
 const files=[];
 async function walk(bucket,prefix){
 for(let offset=0;;offset+=100){
 const items=await get(bucket.list(prefix,{offset,limit:100}));
 for(const item of items){
 const key=prefix?prefix+'/'+item.name:item.name;
 if(!item.id){await walk(bucket,key);continue}
 const download=async()=>{for(let i=0;i<4;i++){try{return Buffer.from(await (await get(bucket.download(key))).arrayBuffer())}catch{await new Promise(r=>setTimeout(r,1000))}}throw Error('download failed')};
 const b=await download();assert(sha(b)===sha(await download()));
 if(!hashes[sha(b)])save(sha(b),b);files.push({bucket:bucket.bucketId,key,item,hash:sha(b)});
 }
 if(items.length<100)break;
 }}
 for(const b of buckets)await walk(db.storage.from(b.id),'');
 save('objects.json',files);return files.length});
save('summary.json',summary);save('manifest.json',{...hashes});console.log(path,summary);if(Object.values(summary).includes("unverified"))process.exitCode=1;