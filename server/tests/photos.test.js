import {it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import sharp from 'sharp';
import express from 'express';
import request from 'supertest';
import {cleanupPhotos,normalisePhoto,photoRouter} from '../src/routes/photos.js';
import customers from '../src/routes/customer.routes.js';
import {signDemoToken} from '../src/utils/demoToken.js';
import {getDemoStore} from '../src/store/demoStore.js';
import {seedDemoFixture} from './demoFixture.js';

const image=()=>sharp({create:{width:16,height:10,channels:3,background:'#fff'}});
it('accepts JPEG, PNG and WebP, strips metadata and rejects mismatched or unsafe content',async()=>{
  for(const format of ['jpeg','png','webp']){
    const buffer=await image().withMetadata().toFormat(format).toBuffer();
    const clean=await normalisePhoto({buffer,mimetype:'image/'+format});
    const info=await sharp(clean).metadata();
    expect(info.format).toBe('webp');
    expect(info.exif).toBeUndefined();
    expect(info.icc).toBeUndefined();
  }
  for(const buffer of [await image().webp().toBuffer(),Buffer.from('<svg/>'),Buffer.from('MZ'),Buffer.alloc(5242881)]){
    await expect(normalisePhoto({buffer,mimetype:'image/png'})).rejects.toThrow();
  }
});

it('authorizes private reads, replacement, deletion and cleanup using isolated PostgreSQL and a storage double',async()=>{
  const pg=new PGlite();
  try{
    for(const name of ['base','photos'])await pg.exec(readFileSync(new URL('../sql/'+name+'.sql',import.meta.url),'utf8'));
    const db={
      async query(sql,params){
        const result=await pg.query(sql,params);
        return {...result,rowCount:result.rows.length||result.affectedRows};
      },
      async connect(){return db},release(){}
    };
    const files=new Map();
    const bucket={id:'custom-references',public:false,file_size_limit:5242880,allowed_mime_types:['image/webp']};
    const storage={
      getBucket:async id=>{expect(id).toBe('custom-references');return {data:bucket}},
      from:id=>{expect(id).toBe('custom-references');return storage},
      upload:async(key,buffer)=>{files.set(key,buffer);return {}},
      download:async key=>({data:new Blob([files.get(key)])}),
      remove:async keys=>{keys.forEach(key=>files.delete(key));return {}}
    };
    seedDemoFixture();
    const app=express();
    app.use(express.json());
    app.use('/customer',customers);
    app.use('/api/v1/photos',photoRouter(db,storage));
    const a=request.agent(app),b=request.agent(app);
    async function register(agent){
      const body={email:randomUUID()+'@example.invalid',password:randomUUID()};
      const response=await agent.post('/customer/register').set('X-MRCAS','shop').send(body).expect(200);
      return response.body.user.id;
    }
    const owner=await register(a);
    await register(b);
    const id=randomUUID(),ref='CR-'+id.toUpperCase();
    await db.query("insert into bazaar.shoppers values ($1,'test@example.invalid','synthetic','synthetic')",[owner]);
    await db.query('insert into bazaar.design_requests values ($1,$2,$3)',[id,owner,JSON.stringify({requestNumber:ref})]);
    const root='/api/v1/photos/',url=root+ref;
    const png=await image().png().toBuffer();
    const upload=(agent,bytes)=>agent.post(url).set('X-MRCAS','shop').attach('photo',bytes,{filename:'ignored',contentType:'image/png'});
    const remove=agent=>agent.delete(url).set('X-MRCAS','shop').send({});
    await request(app).get(url).expect(401);
    await a.post(url).attach('photo',png,'a.png').expect(403);
    await upload(b,png).expect(404);
    await upload(a,Buffer.alloc(5242881)).expect(400);
    await upload(a,Buffer.from('not a photo')).expect(400);
    for(const [field,value] of [['public',true],['id','product-media'],['file_size_limit',null],
      ['file_size_limit',10485760],['allowed_mime_types',['image/webp','image/png']],['allowed_mime_types',null]]){
      const saved=bucket[field];
      bucket[field]=value;
      await upload(a,png).expect(503);
      bucket[field]=saved;
    }
    expect(files.size).toBe(0);
    await upload(a,png).expect(201);
    await a.get(url).expect(200).expect('Content-Type','image/webp').expect('Cache-Control',/no-store/);
    await b.get(url).expect(404);
    await remove(b).expect(404);
    const admin=role=>request(app).get(root+'admin/'+ref).set('Authorization','Bearer '+signDemoToken(getDemoStore().adminUsers.find(u=>u.role===role)));
    await admin('accounts_admin').expect(403);
    await admin('cdft_admin').expect(200);
    const old=[...files.keys()][0];
    await upload(a,png).expect(201);
    expect(files.has(old)).toBe(false);
    expect(files.size).toBe(1);
    await remove(a).expect(204);
    await a.get(url).expect(404);
    expect(files.size).toBe(0);
    const orphan=randomUUID();
    files.set(orphan+'.webp',png);
    await db.query("insert into bazaar.reference_photos values ($1,$2,'pending',now()-interval '2 hours')",[orphan,id]);
    await cleanupPhotos(db,storage);
    expect(files.size).toBe(0);
  }finally{await pg.close()}
},30000);
