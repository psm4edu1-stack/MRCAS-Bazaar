import { afterAll, describe, expect, it } from 'vitest';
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

describe('MRCAS Bazaar Cross-Portal Sync & 5-Role RBAC Integration', () => {
  let superToken = '';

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
      .send({
        name: 'Lotus Silk Thread Brooch',
        category: 'Accessories',
        subcategory: 'Saree Brooches',
        price: 175,
        stockQty: 5,
      });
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
        pickupOnCampus: true,
        items: [{ productId: createdProd.body.product.id, qty: 2 }],
      });
    expect(orderRes.status).toBe(201);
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
    expect(statusUpdate.status).toBe(200);

    const trackRes = await request(app)
      .post('/api/v1/orders/track')
      .send({ orderNumber: createdOrder.orderNumber, phone: '9988776655' });
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.order.orderStatus).toBe('Ready for pick-up');

    // 3. Custom request & Service booking sync (plus blocked date rejection)
    const customRes = await request(app)
      .post('/api/v1/custom-requests')
      .send({
        categoryLabel: 'Accessories — Custom Kundan Bangles',
        details: 'Peacock green and antique gold',
        quantity: 1,
        neededBy: '2026-12-28',
        customerName: 'Custom Tester',
        whatsappNumber: '9123456789',
      });
    expect(customRes.status).toBe(201);

    const blockedRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        serviceName: 'Mehandi',
        eventDate: '2026-12-25',
        timeSlot: 'Morning (9 AM – 12 PM)',
        peopleCount: 1,
        venueType: 'MRCAS campus',
        customerName: 'Blocked Tester',
        whatsappNumber: '9123456789',
      });
    expect(blockedRes.status).toBe(400);

    const bookingRes = await request(app)
      .post('/api/v1/bookings')
      .send({
        serviceName: 'Hair-do',
        eventDate: '2026-12-20',
        timeSlot: 'Afternoon (1 PM – 4 PM)',
        peopleCount: 2,
        venueType: 'MRCAS campus',
        customerName: 'Booking Tester',
        whatsappNumber: '9123456789',
      });
    expect(bookingRes.status).toBe(201);
  });
});
