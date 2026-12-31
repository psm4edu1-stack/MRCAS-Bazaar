import {serviceAddress} from './serviceAddressFixture.js';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createInitialDemoState } from '../src/store/demoStore.js';
import { seedDemoFixture } from './demoFixture.js';
import request from 'supertest';
import app from '../src/app.js';

async function loginAs(email, password) {
  const res = await request(app)
    .post('/api/v1/admin/auth/login')
    .send({ email, password, rememberMe: false });
  expect(res.status).toBe(200);
  expect(res.body.token).toBeTruthy();
  return res.body;
}

async function photo() {
  return sharp({ create:{ width:64,height:64,channels:3,background:'white' } }).png().toBuffer();
}

function publishingFields(fields) {
  return JSON.stringify({ ...fields, longDescription:'Handmade silk thread brooch', status:'active', type:'ready', images:[{alt:fields.name}] });
}

describe('MRCAS Bazaar Cross-Portal Sync & 5-Role RBAC Integration', () => {
  let superToken = '';

  beforeAll(() => {
    const fixture=createInitialDemoState();
    fixture.settings.deliveryFee=0; // Explicit free shipping for synthetic pricing tests only.
    seedDemoFixture(JSON.stringify(fixture));
  });

  afterAll(async () => {
    if (superToken) {
      await request(app)
        .post('/api/v1/admin/demo-reset')
        .set('Authorization', `Bearer ${superToken}`);
    }
  });

  it('rejects unauthenticated access to protected admin routes', async () => {
    const res = await request(app).get('/api/v1/admin/overview');
    expect(res.status).toBe(401);
  });

  it('authenticates all 5 individual administrator roles and enforces strict RBAC', async () => {
    const superAuth = await loginAs('superadmin@mrcas.edu.in', 'Mrcas@2026');
    superToken = superAuth.token;
    expect(superAuth.admin.role).toBe('super_admin');

    const cdftAuth = await loginAs('cdft@mrcas.edu.in', 'Cdft@2026');
    expect(cdftAuth.admin.role).toBe('cdft_admin');

    const viscomAuth = await loginAs('viscom@mrcas.edu.in', 'Viscom@2026');
    expect(viscomAuth.admin.role).toBe('viscom_admin');

    const mktAuth = await loginAs('marketing@mrcas.edu.in', 'Marketing@2026');
    expect(mktAuth.admin.role).toBe('marketing_admin');

    const accAuth = await loginAs('accounts@mrcas.edu.in', 'Accounts@2026');
    expect(accAuth.admin.role).toBe('accounts_admin');

    // VisCom: allowed on media, forbidden on pricing/stock/orders/users
    const mediaOk = await request(app)
      .patch('/api/v1/admin/products/prod-1/media')
      .set('Authorization', `Bearer ${viscomAuth.token}`)
      .send({ photographerName: 'Aravindhan V.' });
    expect(mediaOk.status).toBe(200);

    const viscomPriceDeny = await request(app)
      .patch('/api/v1/admin/products/prod-1/pricing')
      .set('Authorization', `Bearer ${viscomAuth.token}`)
      .send({ price: 99 });
    expect(viscomPriceDeny.status).toBe(403);

    const viscomOrdersDeny = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${viscomAuth.token}`);
    expect(viscomOrdersDeny.status).toBe(403);

    // Marketing: allowed on SEO & offers, gets anonymised customer stats, forbidden on stock/orders/users
    const seoOk = await request(app)
      .patch('/api/v1/admin/products/prod-1/seo')
      .set('Authorization', `Bearer ${mktAuth.token}`)
      .send({ bestseller: true });
    expect(seoOk.status).toBe(200);

    const mktCust = await request(app)
      .get('/api/v1/admin/customers')
      .set('Authorization', `Bearer ${mktAuth.token}`);
    expect(mktCust.status).toBe(200);
    expect(mktCust.body.anonymised).toBe(true);
    expect(mktCust.body.customers).toHaveLength(0);

    const mktStockDeny = await request(app)
      .patch('/api/v1/admin/products/prod-1/stock')
      .set('Authorization', `Bearer ${mktAuth.token}`)
      .send({ stockQty: 999 });
    expect(mktStockDeny.status).toBe(403);

    // Accounts: sees revenue & updates payment, forbidden on fulfilment/products/users
    const accOverview = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${accAuth.token}`);
    expect(accOverview.status).toBe(200);
    expect(accOverview.body.kpis.totalRevenue).not.toBeNull();

    const accProdDeny = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${accAuth.token}`)
      .send({ name: 'Unauthorized Item', category: 'Others', price: 100 });
    expect(accProdDeny.status).toBe(403);

    const accFulfilDeny = await request(app)
      .patch('/api/v1/admin/orders/ord-demo-3/fulfilment')
      .set('Authorization', `Bearer ${accAuth.token}`)
      .send({ orderStatus: 'Delivered' });
    expect(accFulfilDeny.status).toBe(403);

    // CDFT: cannot see financial revenue or mark order Paid or manage Users
    const cdftOverview = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${cdftAuth.token}`);
    expect(cdftOverview.status).toBe(200);
    expect(cdftOverview.body.kpis.totalRevenue).toBeNull();

    const cdftPaymentDeny = await request(app)
      .patch('/api/v1/admin/orders/ord-demo-3/payment')
      .set('Authorization', `Bearer ${cdftAuth.token}`)
      .send({ paymentStatus: 'Paid (Demo)' });
    expect(cdftPaymentDeny.status).toBe(403);

    const cdftUsersDeny = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${cdftAuth.token}`);
    expect(cdftUsersDeny.status).toBe(403);
  });

  it('synchronizes customer orders, admin status updates, products, custom requests, and bookings', async () => {
    const cdftAuth = await loginAs('cdft@mrcas.edu.in', 'Cdft@2026');

    // 1. Admin creates a product -> appears on public storefront
    const createdProd = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${cdftAuth.token}`)
      .field('product',publishingFields({
        name: 'Lotus Silk Thread Brooch',
        category: 'Accessories',
        subcategory: 'Saree Brooches',
        price: 175,
        stockQty: 5,
      })).attach('photos',await photo(),'sample.png');
    expect(createdProd.status).toBe(201);

    const storefrontRes = await request(app).get('/api/v1/storefront');
    expect(storefrontRes.status).toBe(200);
    expect(
      storefrontRes.body.products.some((p) => p.name === 'Lotus Silk Thread Brooch')
    ).toBe(true);

    // 2. Customer places order -> appears in Admin Orders -> CDFT updates status -> Track Order reflects it
    const orderRes = await request(app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Sync Test Customer',
        phone: '9988776655',
        pickupOnCampus: false, address: 'Fixture road', pincode: '600001',
        items: [{ productId: createdProd.body.product.id, qty: 2 }],
      });
    expect(orderRes.status).toBe(201);
    const pickup = await request(app).post('/api/v1/orders').send({
      customerName:'Test buyer',phone:'9000000001',pickupOnCampus:true,
      items:[{productId:createdProd.body.product.id,qty:1}]
    });
    expect(pickup.status).toBe(400);
    const createdOrder = orderRes.body.order;
    expect(createdOrder.total).toBe(350);

    const adminOrders = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${cdftAuth.token}`);
    expect(adminOrders.body.orders.some((o) => o.orderNumber === createdOrder.orderNumber)).toBe(
      true
    );

    const statusUpdate = await request(app)
      .patch(`/api/v1/admin/orders/${createdOrder.id}/fulfilment`)
      .set('Authorization', `Bearer ${cdftAuth.token}`)
      .send({ orderStatus: 'Ready for pick-up' });
    expect(statusUpdate.status).toBe(400);
    const packed = await request(app)
      .patch(`/api/v1/admin/orders/${createdOrder.id}/fulfilment`)
      .set('Authorization', `Bearer ${cdftAuth.token}`)
      .send({ orderStatus: 'Packed' });
    expect(packed.status).toBe(200);

    const trackRes = await request(app)
      .post('/api/v1/orders/track')
      .send({ orderNumber: createdOrder.orderNumber, phone: '9988776655' });
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.order.orderStatus).toBe('Packed');

    // 3. Custom request & Service booking sync (plus blocked date rejection)
    const customRes = await request(app)
      .post('/api/v1/custom-requests')
      .send({
        categoryLabel: 'Accessories — Custom Kundan Bangles',
        details: 'Peacock green and antique gold',
        quantity: 1,
        neededBy: '2099-12-28',
        customerName: 'Custom Tester',
        whatsappNumber: '9123456789',
      });
    expect(customRes.status).toBe(201);

    const shopper=request.agent(app);
    await shopper.post('/api/v1/bookings').set('X-MRCAS','shop').send({}).expect(401);
    await shopper.post('/api/v1/customer/register').set('X-MRCAS','shop').send({
      email:'integration@example.invalid',password:crypto.randomUUID()
    }).expect(200);
    const blockedRes = await shopper
      .post('/api/v1/bookings').set('X-MRCAS','shop')
      .send({
        serviceName: 'Mehandi',
        eventDate: '2026-12-25',
        timeSlot: '09:00',
        peopleCount: 1,
        venueType: 'MRCAS campus',
        customerName: 'Blocked Tester',
        whatsappNumber: '9123456789',
      });
    expect(blockedRes.status).toBe(400);

    const bookingRes = await shopper
      .post('/api/v1/bookings').set('X-MRCAS','shop')
      .send({
        serviceAddress,serviceName: 'Hair-do',
        eventDate: '2099-12-20',
        timeSlot: '13:00',
        peopleCount: 2,
        venueType: 'MRCAS campus',
        customerName: 'Booking Tester',
        whatsappNumber: '9123456789',
      });
    expect(bookingRes.status).toBe(201);
  });

  it('computes prices server-side and enforces stock and coupon rules', async () => {
    const cdftAuth = await loginAs('cdft@mrcas.edu.in', 'Cdft@2026');
    const created = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${cdftAuth.token}`)
      .field('product',publishingFields({ name: 'Foundation Test Brooch', category: 'Accessories', price: 250, stockQty: 1 }))
      .attach('photos',await photo(),'sample.png');
    expect(created.status).toBe(201);
    const productId = created.body.product.id;

    // Client-supplied total/unitPrice must be ignored; catalog price is authoritative.
    const manipulated = await request(app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Pricing Tester',
        phone: '9000000001',
        pickupOnCampus: false, address: 'Fixture road', pincode: '600001',
        total: 1,
        items: [{ productId, qty: 1, unitPrice: 1 }],
      });
    expect(manipulated.status).toBe(201);
    expect(manipulated.body.order.subtotal).toBe(250);
    expect(manipulated.body.order.total).toBe(250);
    expect(manipulated.body.order.items[0].unitPrice).toBe(250);

    const overStock = await request(app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Stock Tester',
        phone: '9000000002',
        pickupOnCampus: false, address: 'Fixture road', pincode: '600001',
        items: [{ productId, qty: 5 }],
      });
    expect(overStock.status).toBe(400);

    const badCoupon = await request(app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Coupon Tester',
        phone: '9000000003',
        pickupOnCampus: false, address: 'Fixture road', pincode: '600001',
        couponCode: 'NOT-REAL',
        items: [{ productId, qty: 1 }],
      });
    expect(badCoupon.status).toBe(400);
  });

  it('keeps delivery drafts restricted and separate from order activation',async()=>{
    const path='/api/v1/admin/settings/delivery';
    const draft={feePaise:null,eligible:['600001'],excluded:[],areas:'Sample',exclusions:''};
    const auth='Bearer '+superToken;
    expect((await request(app).get(path)).status).toBe(401);
    const employee=await loginAs('cdft@mrcas.edu.in','Cdft@2026');
    expect((await request(app).put(path).set('Authorization','Bearer '+employee.token).send(draft)).status).toBe(403);
    for(const bad of [{feePaise:-1},{feePaise:1.5},{eligible:['012345']},{excluded:draft.eligible},{approved:true}]){
      expect((await request(app).put(path).set('Authorization',auth).send({...draft,...bad})).status).toBe(400);
    }
    expect((await request(app).put(path).set('Authorization',auth).send(draft)).status).toBe(200);
    expect((await request(app).get(path).set('Authorization',auth)).body).toEqual({draft,orderingEnabled:false});
  });

  it('rejects invalid admin mutation payloads with 400', async () => {
    const superAuth = await loginAs('superadmin@mrcas.edu.in', 'Mrcas@2026');
    const auth = `Bearer ${superAuth.token}`;

    const cases = [
      ['/api/v1/admin/products/prod-1/pricing', { price: -5 }],
      ['/api/v1/admin/products/prod-1/stock', { stockQty: -1 }],
      ['/api/v1/admin/orders/ord-demo-3/payment', { paymentStatus: 'Totally Paid' }],
      ['/api/v1/admin/settings', { deliveryFee: -10 }],
      [
        '/api/v1/admin/users',
        { fullName: 'X', email: 'not-an-email', password: '123', role: 'hacker' },
      ],
      ['/api/v1/admin/coupons', { code: 'BAD', value: -5 }],
    ];

    for (const [path, payload] of cases) {
      const method = path.endsWith('/users') || path.endsWith('/coupons') ? 'post' : 'patch';
      const res = await request(app)[method](path).set('Authorization', auth).send(payload);
      expect(res.status, `${method.toUpperCase()} ${path} should be rejected`).toBe(400);
    }
  });

  it('exposes demo auth metadata only in allowed environments', async () => {
    const mode = await request(app).get('/api/v1/admin/auth/mode');
    expect(mode.body.authMode).toBe('demo');
    expect(mode.body.allowDemo).toBe(true);

    const demoAccounts = await request(app).get('/api/v1/admin/auth/demo-accounts');
    expect(demoAccounts.status).toBe(200);
    expect(demoAccounts.body.isDemoOnly).toBe(true);
  });
});

it('protects photos, preserves drafts and hides withdrawn products', async () => {
  const auth = await loginAs('superadmin@mrcas.edu.in','Mrcas@2026');
  const token = 'Bearer '+auth.token;
  const url = '/api/v1/admin/products';
  const listing = await request(app).get(url).set('Authorization',token).expect(200);
  expect(Object.keys(listing.body).sort()).toEqual(['categories','makers','maxBytes','mode','products','success']);
  const data = { name:'Test gallery',category:'Accessories',status:'draft',images:[{alt:'Gallery front'}] };
  await request(app).post(url).send(data).expect(401);
  await request(app).post(url).set('Authorization',token).field('product',JSON.stringify(data))
    .attach('photos',Buffer.from('not a photo'),'sample.jpg').expect(400);
  const response = await request(app).post(url).set('Authorization',token).field('product',JSON.stringify(data))
    .attach('photos',await photo(),'sample.png').expect(201);
  const p = response.body.product;
  expect(p.image).toMatch(/webp$/);
  const patch = fields => request(app).patch(url+'/'+p.id).set('Authorization',token).send(fields);
  const detail = () => request(app).get('/api/v1/products/'+p.slug);
  await detail().expect(404);
  await patch({ status:'active' }).expect(400);
  await patch({ images:[{url:'https://example.org/other.jpg',alt:'Other photo'}] }).expect(400);
  await patch({ price:120,stockQty:1,type:'ready',status:'active' }).expect(400);
  await patch({ price:120,longDescription:'Handmade item',type:'ready',status:'active' }).expect(400);
  await patch({ price:120,longDescription:'Handmade item',stockQty:0,type:'ready',status:'active' }).expect(200);
  expect((await detail().expect(200)).body.product.image).toEqual(p.image);
  await patch({ status:'archived' }).expect(200);
  await detail().expect(404);
  await request(app).delete(url+'/'+p.id).set('Authorization',token).expect(200);
  await patch({ status:'active' }).expect(404);
});

it('automates identifiers and previews while preserving existing catalogue metadata', async () => {
  const {token} = await loginAs('superadmin@mrcas.edu.in','Mrcas@2026');
  const url = '/api/v1/admin/products';
  const create = body => request(app).post(url).set('Authorization','Bearer '+token).send(body);
  const change = (id,body) => request(app).patch(url+'/'+id).set('Authorization','Bearer '+token).send(body);
  const name = 'Pearl & Silk';
  const first = (await create({name}).expect(201)).body.product;
  expect(first).toMatchObject({slug:'pearl-silk',status:'draft',lowStockThreshold:5});
  expect(first.stockQty == null).toBe(true);
  expect(first.type == null).toBe(true);
  const longDescription = 'Carefully hand worked details. '.repeat(10);
  const second = (await create({name,category:'Accessories',longDescription}).expect(201)).body.product;
  expect(second.slug).toBe('pearl-silk-2');
  expect(second.sku).toMatch(/^MRCAS-ACC-/);
  expect(second.sku).not.toBe(first.sku);
  expect(second.shortDescription.length).toBeLessThanOrEqual(151);
  expect(longDescription.startsWith(second.shortDescription.slice(0,-1)+' ')).toBe(true);
  await create({name,sku:second.sku.toLowerCase()}).expect(409);
  await change(second.id,{status:'active',type:'custom',price:10}).expect(400);
  const hidden = {shortDescription:'Custom preview',subcategory:'Rings',deliveryInfo:'Existing terms',
    weight:'5 g',lowStockThreshold:2,dimensions:'2 cm',sizes:['S'],featured:true};
  await change(second.id,hidden).expect(200);
  const edited = (await change(second.id,{name:'New name',longDescription:'A new description.'}).expect(200)).body.product;
  expect(edited).toMatchObject({...hidden,slug:second.slug,sku:second.sku,status:'draft'});
  const made = await request(app).patch(url+'/'+second.id).set('Authorization','Bearer '+token)
    .field('product',JSON.stringify({status:'active',type:'custom',price:120,images:[{alt:'Silk detail'}]}))
    .attach('photos',await photo(),'detail.png').expect(200);
  expect(made.body.product.customisable).toBe(true);
  expect(made.body.product.stockQty == null).toBe(true);
  await request(app).get('/api/v1/products/'+second.slug).expect(200);
  await change(second.id,{status:'draft'}).expect(200);
  await request(app).get('/api/v1/products/'+second.slug).expect(404);
});
