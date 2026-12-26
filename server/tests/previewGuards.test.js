import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { seedDemoFixture } from './demoFixture.js';

describe('Staging preview guards (DISABLE_PURCHASES & DISABLE_SUBMISSIONS)', () => {
  const prevPurchases = process.env.DISABLE_PURCHASES;
  const prevSubmissions = process.env.DISABLE_SUBMISSIONS;
  let superToken = '';

  beforeAll(async () => {
    seedDemoFixture();
    const login = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'superadmin@mrcas.edu.in', password: 'Mrcas@2026', rememberMe: false });
    superToken = login.body.token;
  });

  beforeEach(() => {
    process.env.DISABLE_PURCHASES = 'true';
    process.env.DISABLE_SUBMISSIONS = 'true';
  });

  afterEach(() => {
    if (prevPurchases === undefined) delete process.env.DISABLE_PURCHASES;
    else process.env.DISABLE_PURCHASES = prevPurchases;
    if (prevSubmissions === undefined) delete process.env.DISABLE_SUBMISSIONS;
    else process.env.DISABLE_SUBMISSIONS = prevSubmissions;
  });

  it('keeps storefront browsing and product details available while advertising preview flags', async () => {
    const storefront = await request(app).get('/api/v1/storefront').expect(200);
    expect(storefront.body.previewFlags).toEqual({
      purchasesDisabled: true,
      submissionsDisabled: true,
    });
    expect(storefront.body.settings.upiId).toBe('');
    const products = await request(app).get('/api/v1/products').expect(200);
    expect(Array.isArray(products.body.products)).toBe(true);
  });

  it('returns 503 on public purchase, tracking, coupon, and submission routes before auth/validation/DB writes', async () => {
    const purchaseRoutes = [
      ['/api/v1/orders', { items: [] }],
      ['/api/v1/orders/track', { orderNumber: 'MB-2612-0001', phone: '9876543210' }],
      ['/api/v1/coupons/validate', { code: 'WELCOME', subtotal: 100 }],
    ];
    for (const [path, payload] of purchaseRoutes) {
      const res = await request(app).post(path).send(payload);
      expect(res.status, `POST ${path} should return 503`).toBe(503);
      expect(res.body.code).toBe('PURCHASES_DISABLED');
      expect(res.body.message).toBeTruthy();
    }

    const submissionRoutes = [
      ['/api/v1/custom-requests', {}],
      ['/api/v1/bookings', {}],
      ['/api/v1/reviews', {}],
    ];
    for (const [path, payload] of submissionRoutes) {
      const res = await request(app).post(path).send(payload);
      expect(res.status, `POST ${path} should return 503`).toBe(503);
      expect(res.body.code).toBe('SUBMISSIONS_DISABLED');
      expect(res.body.message).toBeTruthy();
    }
  });

  it('returns 503 on admin order, payment, booking, custom-request, and stock mutation routes', async () => {
    const auth = `Bearer ${superToken}`;

    const checks = [
      ['/api/v1/admin/orders/ord-demo-3/fulfilment', { orderStatus: 'Delivered' }],
      ['/api/v1/admin/orders/ord-demo-3/payment', { paymentStatus: 'Paid (Demo)' }],
      ['/api/v1/admin/products/prod-1/stock', { stockQty: 99 }],
      ['/api/v1/admin/products/prod-1', { stockQty: 99 }],
      ['/api/v1/admin/custom-requests/cust-1', { status: 'Quoted' }],
      ['/api/v1/admin/bookings/book-1', { status: 'Confirmed' }],
    ];

    for (const [path, payload] of checks) {
      const res = await request(app)
        .patch(path)
        .set('Authorization', auth)
        .send(payload);
      expect(res.status, `PATCH ${path} should return 503`).toBe(503);
      expect(res.body.message).toBeTruthy();
    }
  });
});
