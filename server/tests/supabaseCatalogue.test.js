import { randomUUID } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
const claims = { sub:'admin', session_id:'fixture', exp:Math.floor(Date.now()/1000)+3600 };
const sessionHeader = 'Bearer mock.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.mock';

const { demo, rpc, audit, records } = vi.hoisted(() => ({
  demo: vi.fn(() => { throw Error('Unexpected demo store access'); }),
  rpc: vi.fn(async () => ({ data:'2026-01-01T00:00:00Z' })),
  audit: vi.fn(async () => ({ error:null })),
  records: vi.fn(table => ({
    data: {
      categories: [{ id:'a', name:'Visible', slug:'visible', is_active:true },
        { id:'b', name:'Inactive', slug:'inactive', is_active:false }],
      products: ['a','b'].map(id => ({ id, category_id:id, slug:id, name:'Database ' + id,
        product_media:[], price:10, status:'active', product_type:'ready' })),
      makers:[], banners:[],
    }[table],
  })),
}));

vi.mock('../src/config/env.js', async importOriginal => {
  const { env } = await importOriginal();
  return { env:{ ...env, allowDemo:false, isSupabaseConfigured:true,
    dataMode:'supabase', authMode:'supabase' } };
});
vi.mock('../src/store/demoStore.js', () => ({
  DATA_DIR:'.', getDemoStore:demo, appendAuditLog:demo, saveDemoStore:demo,
  resetDemoStore:demo, hashPassword:demo, verifyDemoPassword:demo,
}));
vi.mock('../src/config/supabase.js', () => ({
  supabasePublic:{ auth:{ getUser:async () => ({ data:{user:{id:'admin'}} }) } },
  supabaseAdmin:{
    storage:{ from:() => ({}) },
    auth:{admin:{signOut:async (token,scope) => {
      if ('Bearer '+token !== sessionHeader || scope !== 'local') return {error:true};
      revoked = true;
      return {error:null};
    }}},
    rpc(name,args) {
      if (name !== 'admin_session_active') return rpc(name,args);
      return {data:!revoked && args.user_uuid === 'admin' && args.session_uuid === 'fixture'};
    },
    from(table) {
      if (table === 'audit_logs') return { insert:audit };
      return {
        select(){return this}, eq(){return this}, is(){return this}, order(){return this},
        range(){return this}, then(resolve){resolve(records(table))},
        single:async () => ({data:{ id:'admin', is_active:true, role:'super_admin' }}),
      };
    },
  },
}));

let revoked = false;
it('rejects a signed token after Supabase session removal', async () => {
  const auth = { Authorization:sessionHeader };
  const root = '/api/v1/admin/auth/';
  await request(app).get(root+'me').set(auth).expect(200);
  await request(app).post(root+'logout').set(auth).expect(200);
  await request(app).get(root+'me').set(auth).expect(401);
});

afterEach(() => {
  revoked = false;
  expect(demo).not.toHaveBeenCalled();
  vi.clearAllMocks();
});

it('serves the storefront and direct product requests without a local file', async () => {
  for (const path of ['storefront','products']) {
    const {body} = await request(app).get('/api/v1/' + path).expect(200);
    expect(body.dataMode).toBe('supabase');
    expect(body.products.map(p => p.name)).toEqual(['Database a']);
  }
  await request(app).get('/api/v1/products/a').expect(200);
  await request(app).get('/api/v1/products/b').expect(404);
  records.mockReturnValueOnce({error:{message:'Unavailable'}});
  await request(app).get('/api/v1/storefront').expect(503);
});

it('keeps admin authentication and isolates catalogue reads from demo activity', async () => {
  await request(app).get('/api/v1/admin/products').expect(401);
  for (const path of ['overview','products','categories','makers']) {
    const {body} = await request(app).get('/api/v1/admin/' + path).set('Authorization',sessionHeader).expect(200);
    if (path === 'overview') expect(body.kpis).toMatchObject({totalProducts:2, totalOrders:null});
  }
  await request(app).get('/api/v1/admin/orders').set('Authorization',sessionHeader).expect(503);
  await request(app).post('/api/v1/orders').send({}).expect(503);
  expect(rpc).not.toHaveBeenCalled();
});

it('audits product saves in PostgreSQL', async () => {
  const {body} = await request(app).post('/api/v1/admin/products')
    .set('Authorization',sessionHeader).send({name:'New draft'}).expect(201);
  expect(rpc).toHaveBeenCalledWith('save_catalogue_product',expect.any(Object));
  expect(audit).toHaveBeenCalledWith(expect.objectContaining({
    action:'PRODUCT_CREATED', entity_id:body.product.id, admin_id:'admin',
  }));
});

it('shares saved requests with authorized admins and publishes verified styling details',async()=>{
  const api=request.agent(app);
  const root='/api/v1/';
  const auth={Authorization:sessionHeader};
  await api.get(root+'admin/bookings').expect(401);
  const {body:{services}}=await api.get(root+'storefront').expect(200);
  expect(services).toHaveLength(4);
  const service=services[0];
  const requestData={id:randomUUID(),serviceId:service.id,customerName:'Test Guest',
    phone:'9000000000',email:'guest@example.invalid',eventDate:'2099-03-02',timeSlot:'10:00',notes:''};
  const submit=data=>api.post(root+'customer/bookings').set('X-MRCAS','shop').send(data);
  await submit(requestData).expect(401);
  await api.post(root+'customer/register').set('X-MRCAS','shop').send({email:requestData.email,password:randomUUID()}).expect(200);
  await submit(requestData).expect(201);
  const {body}=await api.get(root+'admin/bookings').set(auth).expect(200);
  expect(body.bookings[0]).toMatchObject({email:requestData.email,status:'Pending'});
  await api.patch(root+'admin/services/'+service.id).set(auth).send({durationMinutes:45}).expect(200);
  const overlapping={...requestData,id:randomUUID(),timeSlot:'10:15'};
  await submit(overlapping).expect(201);
  await api.patch(root+'admin/bookings/'+requestData.id).set(auth).send({status:'Confirmed'}).expect(200);
  await api.patch(root+'admin/services/'+service.id).set(auth).send({demo:false,startingPrice:100}).expect(200);
  await api.patch(root+'admin/bookings/'+overlapping.id).set(auth).send({status:'Confirmed'}).expect(409);
  await submit({...requestData,id:randomUUID(),timeSlot:'10:30'}).expect(409);
  await submit({...requestData,id:randomUUID(),timeSlot:'10:45'}).expect(201);
  const updated=await api.get(root+'storefront').expect(200);
  expect(updated.body.services[0]).toMatchObject({demo:false,startingPrice:100});
  expect(updated.text).not.toContain(requestData.email);
  await api.delete(root+'admin/services/'+service.id).set(auth).expect(409);
});
