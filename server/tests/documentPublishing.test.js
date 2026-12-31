import { existsSync,readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import {adminSessions} from '../src/store/adminSessions.js';
import {beforeEach} from 'vitest';
const adminId='00000000-0000-4000-8000-000000000001';
const claims={sub:adminId,session_id:'00000000-0000-4000-8000-000000000002',role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600};
const session={access_token:'mock.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.mock',refresh_token:'fixture'};
let sessionHeader;
beforeEach(()=>{sessionHeader='Bearer '+adminSessions.issue(session,adminId)});
import { previewApp } from '../src/preview.js';
import { normalizeStorefront } from '../../client/src/services/storefront.js';

const state = vi.hoisted(() => ({
  origin:'https://example.supabase.co', role:'cdft_admin', rows:[], uploads:[],
}));

vi.mock('../src/config/env.js', async importOriginal => {
  const { env } = await importOriginal();
  return { env:{ ...env, stagingAdmin:true, allowDemo:false, isSupabaseConfigured:true,
    dataMode:'supabase', authMode:'supabase' } };
});

vi.mock('../src/config/supabase.js', () => ({
  supabasePublic:{auth:{getUser:async () => ({data:{user:{id:'admin'}}})}},
  isolatedAdminAuth:()=>({
    refreshSession:async()=>({data:{session}}),
    getUser:async()=>({data:{user:{id:adminId}}}),
  }),
  supabaseAdmin:{
    storage:{from:()=>({
      upload:async (key,bytes)=>{state.uploads.push(bytes.length);return {}},
      getPublicUrl:key=>({data:{publicUrl:state.origin+'/storage/v1/object/public/product-media/'+key}}),
    })},
    from(table) {
      return {
        select(){return this}, eq(){return this}, is(){return this}, order(){return this},
        range(){return this}, insert:async()=>({}),
        single:async()=>({data:{id:adminId,is_active:true,role:state.role}}),
        then(resolve){resolve({data:{
          products:state.rows, makers:[],
          categories:[{id:'a',name:'Accessories',slug:'accessories',is_active:true}],
        }[table]})},
      };
    },
    async rpc(name,{item,photos}) {
      expect(name).toBe('save_catalogue_product');
      state.rows.push({...item,category:{name:'Accessories'},product_media:photos.map((p,i)=>({
        media_type:'image',media_url:p.url,alt_text:p.alt,display_order:i,
      }))});
      return {data:'2026-01-01T00:00:00Z'};
    },
  },
}));

const endpoint='/api/v1/admin/products';
const adminGet = path => request(app).get(endpoint+path).set('Authorization',sessionHeader);
it('restricts document access to authenticated product creators', async () => {
  await request(app).get(endpoint+'/document').expect(401);
  state.role='accounts_admin';
  await adminGet('/document').expect(403);
  await adminGet('/document/1').expect(403);
  state.role='cdft_admin';
  await adminGet('/document/15').expect(404);
  await request(app).get('/api/v1/storefront').expect(404);
});

// Private Word assets stay on the operator's computer, outside version control.
it.skipIf(!existsSync(new URL('../data/document-review/products.json',import.meta.url)))(
  'publishes a reviewed document entry with real JPEGs to the simulated storefront', async () => {
    const {body:{entries}} = await adminGet('/document').expect(200);
    expect(entries).toHaveLength(9);
    expect(entries[2].name).toMatch(/Rings/);
    expect(new Set(entries.flatMap(p=>p.photos)).size).toBe(14);
    const item=entries[0];
    const upload = request(app).post(endpoint).set('Authorization',sessionHeader)
      .field('product', JSON.stringify({
        name:item.name, longDescription:item.longDescription, category:item.category,
        material:item.material,careInstructions:item.careInstructions,
        price:10,stockQty:1,type:'ready',status:'active',images:item.photos.map(()=>({alt:item.name})),
      }));
    for (const photo of item.photos) {
      const res=await adminGet('/document/'+photo).expect(200);
      upload.attach('photos',res.body,'sample.jpeg');
    }
    const saved=await upload.expect(201);
    expect(state.uploads).toHaveLength(4);
    const db={from(){return this},select(){return this},is(){return this},order(){return this},
      eq(key,value){if(key==='status') this.status=value; return this},
      range(start){return {data:state.rows.filter(p=>p.status===this.status).slice(start)}}};
    const shop = request(previewApp(db,state.origin));
    const {body}=await shop.get('/api/v1/storefront').expect(200);
    const [product]=normalizeStorefront(body).products;
    expect(product).toMatchObject({id:saved.body.product.id,name:item.name,price:10,categorySlug:'accessories'});
    expect(product.images).toHaveLength(2);
    state.rows[0].status='draft';
    expect((await shop.get('/api/v1/storefront')).body.products).toEqual([]);
  });

it('uploads two original JPEGs through the authenticated editor and creates WebP pairs',async()=>{
  state.uploads.length=0;
  state.rows.length=0;
  state.role='cdft_admin';
  const source=new URL('../../docs/reference-assets/catalogue-review/',import.meta.url);
  const [entry]=JSON.parse(readFileSync(new URL('entries.json',source),'utf8'));
  const upload=request(app).post(endpoint).set('Authorization',sessionHeader)
    .field('product',JSON.stringify({
      name:entry.name,longDescription:entry.longDescription,category:'Accessories',
      type:'ready',status:'draft',images:entry.files.map(()=>({alt:entry.name}))
    }));
  for(const file of entry.files)upload.attach('photos',readFileSync(new URL(file,source)),file);
  const {body}=await upload.expect(201);
  expect(body.product.images).toHaveLength(2);
  expect(state.uploads).toHaveLength(4);
  expect(state.uploads.every(n=>n>0)).toBe(true);
  expect(state.rows[0].status).toBe('draft');
});
