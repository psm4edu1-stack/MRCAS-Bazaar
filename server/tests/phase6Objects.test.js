import {it, expect} from 'vitest';
import sharp from 'sharp';
import {capture} from '../src/scripts/staging-storage.mjs';
import {reconcile} from '../src/scripts/rehearse17.mjs';

const bytes=await sharp({create:{width:3,height:2,channels:3,background:'maroon'}}).webp().toBuffer();
const buckets=[{id:'custom-references',public:false},{id:'product-media',public:true},{id:'site-assets',public:true}];
const row={id:'sample',name:'items/sample.webp',bucket_id:'product-media',metadata:{size:bytes.length,mimetype:'image/webp',eTag:'fixture'}};
const pack=object=>capture(async()=>({buckets,objects:[object]}),async()=>bytes);
it('matches recovered bytes to the database identity, path, MIME, length and ETag',async()=>{
  expect((await reconcile([row],await pack(row)))['product-media']).toBe(1);
});
it.each(['id','name','bucket_id','eTag','size','mimetype','bytes','signature'])('rejects %s mismatches',async field=>{
  const source=structuredClone(row);
  if (field in row) source[field]='changed';
  else source.metadata[field]='changed';
  if(field==='signature')source.metadata.mimetype='image/jpeg';
  const data=await pack(field==='signature'?source:row);
  if(field==='bytes')data[data.length-1]^=1;
  await expect(reconcile([source],data)).rejects.toThrow();
});
