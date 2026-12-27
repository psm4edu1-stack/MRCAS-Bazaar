import {catalogue} from '../server/src/store/catalogue.js';
import {env} from '../server/src/config/env.js';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import sharp from '../server/node_modules/sharp/dist/index.cjs';
assert(env.localMarket&&!env.isProduction);
const data=await catalogue(true);
const categories=data.categories.map(({id,name,slug,sortOrder})=>({id,name,slug,sortOrder}));
assert.deepEqual(categories.map(c=>c.name).sort(),['Accessories','Home Decor','Others']);
assert.equal(data.products.length,9);
mkdirSync('interactive-demo/public/photos',{recursive:true});
let n=0;
const products=[];
for(const p of data.products){
 assert(p.status==='active'&&!p.name.includes('[Demo]')&&p.images.length&&Number.isInteger(p.stockQty)&&p.stockQty>=0&&p.price>0);
 const out=Object.fromEntries('id name slug price type category categoryId categorySlug stockQty shortDescription longDescription material dimensions weight careInstructions colours sizes status subcategory featured createdAt'.split(' ').map(k=>[k,p[k]]));
 out.images=[];
 for(const photo of p.images){
  const name='/photos/'+(++n);
  async function save(url,path){
   assert(new URL(url).origin===env.SUPABASE_URL);
   const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});assert(r.ok);
   const bytes=Buffer.from(await r.arrayBuffer());const metadata=await sharp(bytes).metadata();assert(metadata.format==='webp'&&!metadata.exif);
   writeFileSync('interactive-demo/public'+path,bytes);
  }
  await Promise.all([save(photo.url,name+'.webp'),save(photo.thumbnail,name+'-small.webp')]);
  out.images.push({url:name+'.webp',thumbnail:name+'-small.webp',alt:p.name});
 }
 out.image=out.images[0].url;
 products.push(out);
}
assert.equal(n,14);
console.log(products.map(p=>[p.name,p.price,p.stockQty]));
writeFileSync('interactive-demo/catalogue.json',JSON.stringify({products,categories},null,2));