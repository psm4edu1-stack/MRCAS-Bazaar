import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import request from 'supertest';
import { previewApp } from '../src/preview.js';

const origin = 'https://example.supabase.co';
it('serves only the preview and denies write paths', async () => {
  const app = request(previewApp(null, origin));
  await app.get('/').expect(200);
  await app.get('/preview.js').expect(200);
  for (const path of ['orders','admin/auth/login','bookings','reviews','coupons/validate']) {
    await app.post('/api/v1/' + path).expect(405);
  }
  await app.get('/api/v1/admin/auth/demo-accounts').expect(404);
  await app.get('/checkout').expect(404);
  await app.get('/api/v1/storefront').expect(503);
});

it('uses the staging catalogue without local records or private fields', async () => {
  const db = {
    from(){return this}, select(){return this}, eq(){return this}, is(){return this}, order(){return this},
    range(start) {
      return { data: start ? [] : [{name:'Sample', price:50, category:{name:'Craft'},
        sku:'internal', product_media:[{media_type:'image',media_url:'https://example.org/private'}]}] };
    },
  };
  const res = await request(previewApp(db, origin)).get('/api/v1/storefront').expect(200);
  expect(res.body).toEqual({readOnly:true,products:[{name:'Sample',category:'Craft',price:50}]});
});

it('serves exactly the college sample placeholders and preserves the image allowlist', async () => {
  const sql = readFileSync(new URL('../../supabase/college-demo.sql', import.meta.url), 'utf8');
  const paths = [...new Set(sql.match(/\/images\/[a-z-]+\.svg/g))];
  expect(paths).toHaveLength(8);
  const rows = [...paths, '/images/upi-qr-demo.svg'].map(media_url => ({
    name:'[Demo] Sample', price:1, category:{name:'Sample'},
    product_media:[{media_type:'image', media_url}],
  }));
  const db = {
    from(){return this}, select(){return this}, eq(){return this}, is(){return this}, order(){return this},
    range(start){return {data:start ? [] : rows}},
  };
  const app = request(previewApp(db, origin));
  const {body} = await app.get('/api/v1/storefront').expect(200);
  expect(body.products.map(p => p.image)).toEqual([...paths, undefined]);
  for (const path of paths) await app.get(path).expect(200).expect('Content-Type', /image\/svg/);
  await app.get('/images/upi-qr-demo.svg').expect(404);
  await app.get('/images/hero-craft.svg').expect(404);
});
