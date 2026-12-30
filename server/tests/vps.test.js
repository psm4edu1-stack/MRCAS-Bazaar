import {it,expect,vi} from 'vitest';
import request from 'supertest';
vi.mock('../src/config/env.js',async original=>({env:{...(await original()).env,vpsPeer:true}}));
import app from '../src/app.js';
import {catalogue} from '../src/store/catalogue.js';
const query=vi.hoisted(()=>vi.fn());
vi.mock('../src/store/postgres.js',async original=>({...await original(),pool:{query}}));
vi.mock('../src/config/supabase.js',async original=>({...await original(),supabaseAdmin:{storage:{from:vi.fn()}}}));
it('blocks writes even from loopback and filters the private snapshot',async()=>{
  vi.stubEnv('DISABLE_PURCHASES','true');
  try{
    for(const path of ['admin/auth/login','customer/register','orders','bookings','payments']){
      await request(app).post('/api/v1/'+path).send({}).expect(503);
    }
    query.mockImplementation(async sql=>{
      const data=sql.includes('source_products')?[{id:'a',category_id:'c',status:'active'},{id:'b',status:'draft'}]:
        sql.includes('source_categories')?[{id:'c',name:'Test',is_active:true}]:
        sql.includes('source_product_media')?[{product_id:'a',media_type:'image',media_url:'/fixture.webp'}]:[];
      return {rows:data.map(payload=>({payload}))};
    });
    const result=await catalogue(true);
    expect(result.products).toHaveLength(1);
    expect(result.products[0].image).toBe('/fixture.webp');
  }finally{vi.unstubAllEnvs()}
});
