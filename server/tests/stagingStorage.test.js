import { expect, it } from 'vitest';
import { capture, recover } from '../src/scripts/staging-storage.mjs';

const fixture = {
  buckets:[
    {id:'custom-references',public:false},
    {id:'product-media',public:true},
    {id:'site-assets',public:true},
  ],
  objects:[
    {bucket_id:'product-media',name:'level/one/image.webp',metadata:{size:4}},
    {bucket_id:'custom-references',name:'level/one/image.webp',metadata:{size:4}},
    {bucket_id:'site-assets',name:'empty',metadata:{size:0}},
  ],
};
const read = async row => row.metadata.size ? Buffer.from([0,255,10,row.bucket_id.length]) : Buffer.alloc(0);
const list = async () => structuredClone(fixture);
it('recovers original binary objects, nested paths and empty files across all buckets',async()=>{
  const recovered = [];
  expect(recover(await capture(list,read),(row,bytes)=>recovered.push([row,bytes])))
    .toEqual({'product-media':1,'custom-references':1,'site-assets':1});
  for (const [index,row] of fixture.objects.entries()) expect(recovered[index]).toEqual([row,await read(row)]);
});
it.each(['visibility','missing','duplicate','traversal','oversize','version'])('rejects unsafe %s',async mode=>{
  const data = await list();
  if (mode==='visibility') data.buckets[0].public=true;
  if (mode==='missing') data.buckets.pop();
  if (mode==='duplicate') data.objects.push(data.objects[0]);
  if (mode==='traversal') data.objects[0].name='../private';
  if (mode==='oversize') data.objects[0].metadata.size=256*1024*1024;
  if (mode==='version') data.objects[0].archived_at='2026-12-29';
  await expect(capture(async()=>data,read)).rejects.toThrow();
});
it('rejects inventory drift and short downloads',async()=>{
  let calls=0;
  await expect(capture(async()=>({...fixture,revision:calls++}),read)).rejects.toThrow();
  await expect(capture(list,async()=>Buffer.alloc(0))).rejects.toThrow();
});
it('rejects corrupted, truncated and extended archives before releasing any bytes',async()=>{
  const data = await capture(list,read);
  const corrupt = Buffer.from(data);
  corrupt[corrupt.length-1]^=1;
  const received = [];
  for (const bytes of [corrupt,data.subarray(0,-1),Buffer.concat([data,Buffer.alloc(1)])]) {
    expect(()=>recover(bytes,entry=>received.push(entry))).toThrow();
  }
  expect(received).toHaveLength(0);
});
