import { beforeAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import app from '../src/app.js';
import { seedDemoFixture, file } from './demoFixture.js';
import { getDemoStore } from '../src/store/demoStore.js';
import { signDemoToken } from '../src/utils/demoToken.js';
import { readFileSync } from 'node:fs';
import { adminRequest } from '../../admin/src/services/apiClient.js';

const admin = '/api/v1/admin/';
const auth = (role = 'cdft_admin') => 'Bearer ' + signDemoToken(getDemoStore().adminUsers.find(a => a.role === role));
beforeAll(() => seedDemoFixture());

it.each(['services','categories'])('validates %s inputs and enforces permissions', async resource => {
  const path = admin + resource;
  const service = resource === 'services';
  const method = service ? 'patch' : 'delete';
  const url = path + (service ? '/srv-1' : '/cat-1');
  await request(app)[method](url).expect(401);
  await request(app)[method](url).set('Authorization',auth('accounts_admin')).expect(403);
  await request(app)[method](path+'/!').set('Authorization',auth()).send({name:'Test'}).expect(400);
  await request(app)[method](url+'9999').set('Authorization',auth()).send({name:'Test'}).expect(404);
  await request(app).post(path).set('Authorization',auth()).send({}).expect(400);
  await request(app).patch(url).set('Authorization',auth()).send({}).expect(400);
  await request(app).patch(url).set('Authorization',auth()).send({name:12}).expect(400);
});

it('applies partial service updates, preserves omitted media and returns saved values', async () => {
  const path = admin+'services/srv-1';
  const headers = { Authorization:auth() };
  const original = (await request(app).get(path).set(headers).expect(200)).body.service;
  let expected = { ...original };
  for (const change of [{name:'Updated service'}, {description:'New description'}, {startingPrice:125},
    {startingPrice:0,description:'Combined update',isActive:false}, {isActive:true}]) {
    const {body} = await request(app).patch(path).set(headers).send(change).expect(200);
    Object.assign(expected,change);
    if ('startingPrice' in change) expected.pricePlaceholder = 'Starting from ₹'+change.startingPrice;
    expect(body.service).toEqual(expected);
  }
  for (const invalid of [{startingPrice:-1},{image:'https://invalid'},{image:'upload'},{isActive:'false'}])
    await request(app).patch(path).set(headers).send(invalid).expect(400);
  const png = await sharp({create:{width:12,height:12,channels:3,background:'white'}}).png().toBuffer();
  const uploaded = await request(app).patch(path).set(headers).field('service',JSON.stringify({image:'upload'}))
    .attach('photos',png,'photo.png').expect(200);
  expect(uploaded.body.service.image).not.toBe(original.image);
  expect(JSON.parse(readFileSync(file)).services.find(s => s.id === original.id)).toEqual(uploaded.body.service);
  await request(app).delete(path).set(headers).expect(409);
});

it('does not expose server error details', async () => {
  const lookup = vi.spyOn(getDemoStore().services, 'find').mockImplementationOnce(() => {
    throw new Error('Private diagnostic');
  });
  try {
    const response = await request(app).get(admin+'services/srv-1').set('Authorization',auth()).expect(500);
    expect(response.body).toEqual({success:false,message:'Internal server error.'});
  } finally { lookup.mockRestore(); }
});

it('rechecks category usage, reassigns without deleting products and blocks labels until cleared', async () => {
  const headers = { Authorization:auth() };
  const path = admin+'categories/cat-1';
  const store = getDemoStore();
  const ids = store.products.map(p => p.id);
  const preview = await request(app).get(path).set(headers).expect(200);
  expect(preview.body.dependencies.productCount).toBeGreaterThan(0);
  expect(preview.body.dependencies.canDelete).toBe(false);
  await request(app).delete(path).set(headers).expect(409);
  await request(app).post(path+'/reassign').set(headers).send({targetId:'cat-1'}).expect(400);
  await request(app).post(path+'/reassign').set(headers).send({targetId:'cat-998'}).expect(404);
  const moved = await request(app).post(path+'/reassign').set(headers).send({targetId:'cat-3'}).expect(200);
  expect(moved.body.reassigned).toBe(preview.body.dependencies.productCount);
  expect(store.products.map(p=>p.id)).toEqual(ids);
  expect(store.products.some(p=>p.categorySlug==='home-decor')).toBe(false);
  const after = await request(app).get(path).set(headers).expect(200);
  expect(after.body.dependencies.productCount).toBe(0);
  expect(after.body.dependencies.subcategoryCount).toBeGreaterThan(0);
  await request(app).delete(path).set(headers).expect(409);
  const created = await request(app).post(admin+'categories').set(headers).send({name:'Storage',subcategories:['Small']}).expect(201);
  const empty = admin+'categories/'+created.body.category.id;
  await request(app).delete(empty).set(headers).expect(409);
  for (const isActive of [false,true]) {
    const response = await request(app).patch(empty).set(headers).send({subcategories:[],isActive}).expect(200);
    expect(response.body.category.isActive).toBe(isActive);
  }
  await request(app).delete(empty).set(headers).expect(200);
  await request(app).get(empty).set(headers).expect(404);
});

it('uses the admin API client for service CRUD and propagates blocked category errors', async () => {
  const token = auth().slice('Bearer '.length);
  vi.stubGlobal('localStorage', { getItem:() => token });
  vi.stubGlobal('fetch', async (url, options) => {
    const call = request(app)[(options.method || 'GET').toLowerCase()](new URL(url).pathname)
      .set(Object.fromEntries(options.headers));
    const response = await (options.body ? call.send(options.body) : call);
    return Response.json(response.body, {status:response.status});
  });
  try {
    const path = '/admin/services';
    const { service } = await adminRequest(path, { method:'POST', body:JSON.stringify({name:'Test service',description:'Booking'}) });
    const item = path+'/'+service.id;
    await adminRequest(item, { method:'PATCH', body:JSON.stringify({isActive:true}) });
    expect((await adminRequest(path)).services).toContainEqual(expect.objectContaining({id:service.id,isActive:true}));
    await adminRequest(item, { method:'DELETE' });
    await expect(adminRequest(item)).rejects.toMatchObject({status:404});
    await expect(adminRequest('/admin/categories/cat-1',{method:'DELETE'})).rejects.toMatchObject({status:409});
  } finally { vi.unstubAllGlobals(); }
});

it('renames linked products without changing routes and prevents linked category deletion', async () => {
  const category = getDemoStore().categories.find(c => c.slug === 'accessories');
  const endpoint = admin + 'categories/' + category.id;
  await request(app).patch(endpoint).set('Authorization',auth()).send({ name:'Jewellery' }).expect(200);
  const { body } = await request(app).get('/api/v1/storefront').expect(200);
  expect(body.products.find(p => p.categorySlug === 'accessories').category).toBe('Jewellery');
  await request(app).delete(endpoint).set('Authorization',auth()).expect(409);
  const added = await request(app).post(admin+'categories').set('Authorization',auth()).send({name:'Craft paper'}).expect(201);
  const path = admin + 'categories/' + added.body.category.id;
  await request(app).delete(path).set('Authorization',auth('accounts_admin')).expect(403);
  await request(app).delete(path).set('Authorization',auth()).expect(200);
  expect(JSON.parse(readFileSync(file)).categories.some(c => c.name === 'Craft paper')).toBe(false);
});

it('stores service photos and banners, edits visibility and removes banner without losing the card image', async () => {
  const data = { name:'Paper craft', description:'Workshop', startingPrice:100, isActive:true, image:'upload', banner:'upload' };
  const png = await sharp({create:{width:32,height:32,channels:3,background:'white'}}).png().toBuffer();
  const path = admin + 'services';
  await request(app).post(path).set('Authorization',auth('accounts_admin')).send(data).expect(403);
  await request(app).post(path).set('Authorization',auth()).field('service',JSON.stringify(data))
    .attach('photos',Buffer.from('bad'),'invalid.png').expect(400);
  const result = await request(app).post(path).set('Authorization',auth()).field('service',JSON.stringify(data))
    .attach('photos',png,'image.png').attach('photos',png,'banner.png').expect(201);
  const { id, image, banner } = result.body.service;
  expect(image).not.toBe(banner);
  for (const url of [image,banner]) await request(app).get(new URL(url).pathname).expect(200);
  const services = async () => (await request(app).get('/api/v1/storefront')).body.services;
  expect(await services()).toContainEqual(expect.objectContaining({ id, image, banner }));
  await request(app).patch(path+'/'+id).set('Authorization',auth())
    .send({...data, image:'keep',banner:'remove',isActive:false}).expect(200);
  expect(await services()).not.toContainEqual(expect.objectContaining({ id }));
  expect(JSON.parse(readFileSync(file)).services.find(s => s.id === id)).toMatchObject({image,banner:'',isActive:false});
});
