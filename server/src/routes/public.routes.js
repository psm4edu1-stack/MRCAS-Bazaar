import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { orderTrackLimiter, submissionLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { appendAuditLog, getDemoStore, saveDemoStore } from '../store/demoStore.js';

const router = Router();

const couponValidateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotal: z.coerce.number().min(0),
});

const orderCreateSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  pickupOnCampus: z.boolean().default(true),
  address: z.string().trim().max(400).optional().default(''),
  pincode: z.string().trim().max(10).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.coerce.number().int().min(1).max(50),
        selectedSize: z.string().max(80).optional().default(''),
        selectedColour: z.string().max(80).optional().default(''),
        personalisationNote: z.string().max(240).optional().default(''),
      })
    )
    .min(1),
});

const orderTrackSchema = z.object({
  orderNumber: z.string().trim().min(4).max(30),
  phone: z.string().trim().min(10).max(20),
});

const customRequestSchema = z.object({
  categoryLabel: z.string().trim().min(2).max(140),
  details: z.string().trim().min(4).max(1500),
  referenceFileName: z.string().trim().max(260).optional().default(''),
  referenceImageData: z.string().max(600000).optional().default(''),
  quantity: z.coerce.number().int().min(1).max(100).default(1),
  neededBy: z.string().trim().max(30).optional().default(''),
  customerName: z.string().trim().min(2).max(120),
  whatsappNumber: z.string().trim().min(10).max(20),
  additionalNotes: z.string().trim().max(500).optional().default(''),
  whatsappConsent: z.boolean().optional().default(true),
});

const bookingSchema = z.object({
  serviceName: z.string().trim().min(2).max(80),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid YYYY-MM-DD date required'),
  timeSlot: z.string().trim().min(2).max(80),
  peopleCount: z.coerce.number().int().min(1).max(50).default(1),
  venueType: z.string().trim().min(2).max(60),
  venueAddress: z.string().trim().max(300).optional().default(''),
  customerName: z.string().trim().min(2).max(120),
  whatsappNumber: z.string().trim().min(10).max(20),
  notes: z.string().trim().max(600).optional().default(''),
});

const reviewSchema = z.object({
  productId: z.string().min(1),
  reviewerName: z.string().trim().min(2).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().min(4).max(600),
});

function nextOrderNumber(orders) {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `MB-${yy}${mm}-`;
  const maxSeq = orders.reduce((max, ord) => {
    if (ord.orderNumber?.startsWith(prefix)) {
      const n = parseInt(ord.orderNumber.slice(prefix.length), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }
    return max;
  }, 0);
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function normalizePhone(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

router.get('/storefront', (req, res) => {
  const store = getDemoStore();
  res.json({
    success: true,
    dataMode: env.isSupabaseConfigured ? 'supabase' : 'demo_store',
    isDemoOnly: !env.isSupabaseConfigured,
    categories: store.categories.filter((c) => c.isActive),
    products: store.products.filter((p) => p.status === 'active'),
    services: store.services.filter((s) => s.isActive),
    offers: store.offers.filter((o) => o.isActive),
    banners: store.banners.filter((b) => b.isActive),
    makers: store.makers.filter((m) => m.consentGiven && m.status !== 'archived'),
    reviews: store.reviews.filter((r) => r.approved),
    blockedDates: store.blockedDates,
    settings: {
      storeName: store.settings.storeName,
      collegeName: store.settings.collegeName,
      whatsappNumber: store.settings.whatsappNumber,
      upiId: store.settings.upiId,
      deliveryFee: store.settings.deliveryFee,
      campusPickupLabel: store.settings.campusPickupLabel,
    },
  });
});

router.get('/products', (req, res) => {
  const store = getDemoStore();
  const { category, q, maker } = req.query;
  let items = store.products.filter((p) => p.status === 'active');

  if (category) {
    items = items.filter((p) => p.categorySlug === category);
  }
  if (maker) {
    items = items.filter((p) => p.makerId === maker);
  }
  if (q) {
    const lower = String(q).trim().toLowerCase();
    items = items.filter((p) =>
      `${p.name} ${p.category} ${p.subcategory} ${p.makerName} ${p.shortDescription}`
        .toLowerCase()
        .includes(lower)
    );
  }

  res.json({
    success: true,
    dataMode: env.isSupabaseConfigured ? 'supabase' : 'demo_store',
    products: items,
  });
});

router.get('/products/:slug', (req, res) => {
  const store = getDemoStore();
  const product = store.products.find(
    (p) => p.slug === req.params.slug && p.status === 'active'
  );
  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found.' });
  }
  const reviews = store.reviews.filter((r) => r.productId === product.id && r.approved);
  return res.json({ success: true, product, reviews });
});

router.post('/coupons/validate', validate(couponValidateSchema), (req, res) => {
  const store = getDemoStore();
  const code = req.body.code.toUpperCase();
  const subtotal = Number(req.body.subtotal);
  const coupon = store.coupons.find((c) => c.code.toUpperCase() === code && c.isActive);

  if (!coupon) {
    return res.status(404).json({ success: false, message: 'Invalid or inactive coupon code.' });
  }
  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    return res.status(400).json({ success: false, message: 'Coupon usage limit reached.' });
  }
  if (subtotal < Number(coupon.minOrderAmount || 0)) {
    return res.status(400).json({
      success: false,
      message: `Minimum order of ₹${coupon.minOrderAmount} required for code ${coupon.code}.`,
    });
  }

  const discountAmount =
    coupon.discountType === 'percent'
      ? Math.round((subtotal * Number(coupon.value)) / 100)
      : Math.min(subtotal, Number(coupon.value));

  return res.json({
    success: true,
    coupon: {
      code: coupon.code,
      discountType: coupon.discountType,
      value: coupon.value,
      discountAmount,
    },
  });
});

router.post('/orders', submissionLimiter, validate(orderCreateSchema), (req, res) => {
  const store = getDemoStore();
  const body = req.body;
  const cleanPhone = normalizePhone(body.phone);
  if (cleanPhone.length < 10) {
    return res.status(400).json({ success: false, message: 'Valid 10-digit mobile number is required.' });
  }
  if (!body.pickupOnCampus && (!body.address.trim() || !/^\d{6}$/.test(body.pincode))) {
    return res.status(400).json({
      success: false,
      message: 'Delivery address and 6-digit PIN code are required for home delivery.',
    });
  }

  // Server-side price lookup & calculation (never trust client totals)
  const resolvedItems = [];
  for (const item of body.items) {
    const prod = store.products.find((p) => p.id === item.productId && p.status === 'active');
    if (!prod) {
      return res.status(400).json({
        success: false,
        message: `Product '${item.productId}' is unavailable.`,
      });
    }
    resolvedItems.push({
      productId: prod.id,
      name: prod.name,
      qty: item.qty,
      unitPrice: Number(prod.price),
      selectedSize: item.selectedSize || prod.sizes?.[0] || '',
      selectedColour: item.selectedColour || prod.colours?.[0] || '',
      personalisationNote: item.personalisationNote || '',
    });
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  let discountAmount = 0;
  let appliedCoupon = '';

  if (body.couponCode) {
    const cpn = store.coupons.find(
      (c) => c.code.toUpperCase() === body.couponCode.toUpperCase() && c.isActive
    );
    if (cpn && subtotal >= Number(cpn.minOrderAmount || 0)) {
      discountAmount =
        cpn.discountType === 'percent'
          ? Math.round((subtotal * Number(cpn.value)) / 100)
          : Math.min(subtotal, Number(cpn.value));
      cpn.usedCount = Number(cpn.usedCount || 0) + 1;
      appliedCoupon = cpn.code;
    }
  }

  const shippingFee = body.pickupOnCampus ? 0 : Number(store.settings.deliveryFee || 60);
  const total = Math.max(0, subtotal - discountAmount) + shippingFee;
  const orderNumber = nextOrderNumber(store.orders);

  const newOrder = {
    id: `ord-${Date.now()}`,
    orderNumber,
    customerName: body.customerName,
    phone: cleanPhone,
    email: body.email || '',
    pickupOnCampus: body.pickupOnCampus,
    address: body.pickupOnCampus ? store.settings.campusPickupLabel : body.address,
    pincode: body.pickupOnCampus ? '625005' : body.pincode,
    notes: body.notes || '',
    items: resolvedItems,
    subtotal,
    discountAmount,
    couponCode: appliedCoupon,
    shippingFee,
    total,
    paymentMethod: 'Demo UPI Confirmation',
    paymentStatus: 'Pending Verification (Demo)',
    orderStatus: 'New',
    createdAt: new Date().toISOString(),
  };

  // Decrement ready stock
  for (const item of resolvedItems) {
    const prod = store.products.find((p) => p.id === item.productId);
    if (prod && prod.type === 'ready') {
      prod.stockQty = Math.max(0, Number(prod.stockQty) - item.qty);
    }
  }

  store.orders.unshift(newOrder);
  appendAuditLog(
    { email: 'customer@storefront', role: 'guest' },
    'ORDER_CREATED',
    'order',
    newOrder.orderNumber,
    `Customer ${newOrder.customerName} placed order ${newOrder.orderNumber} (₹${newOrder.total}).`
  );
  saveDemoStore();

  return res.status(201).json({
    success: true,
    dataMode: env.isSupabaseConfigured ? 'supabase' : 'demo_store',
    order: newOrder,
  });
});

router.post('/orders/track', orderTrackLimiter, validate(orderTrackSchema), (req, res) => {
  const store = getDemoStore();
  const cleanNum = req.body.orderNumber.toUpperCase();
  const cleanPhone = normalizePhone(req.body.phone);

  const matched = store.orders.find(
    (o) => o.orderNumber.toUpperCase() === cleanNum && normalizePhone(o.phone) === cleanPhone
  );

  if (!matched) {
    return res.status(404).json({
      success: false,
      message: 'No order found matching that Order ID and mobile number.',
    });
  }

  return res.json({
    success: true,
    order: {
      orderNumber: matched.orderNumber,
      customerName: matched.customerName,
      pickupOnCampus: matched.pickupOnCampus,
      address: matched.address,
      items: matched.items,
      subtotal: matched.subtotal,
      discountAmount: matched.discountAmount || 0,
      shippingFee: matched.shippingFee,
      total: matched.total,
      paymentStatus: matched.paymentStatus,
      orderStatus: matched.orderStatus,
      createdAt: matched.createdAt,
    },
  });
});

router.post('/custom-requests', submissionLimiter, validate(customRequestSchema), (req, res) => {
  const store = getDemoStore();
  const body = req.body;
  const cleanPhone = normalizePhone(body.whatsappNumber);
  if (cleanPhone.length < 10) {
    return res.status(400).json({ success: false, message: 'Valid 10-digit WhatsApp number is required.' });
  }

  const nextSeq = store.customRequests.length + 1;
  const requestNumber = `CR-2612-${String(nextSeq).padStart(2, '0')}`;
  const record = {
    id: `cust-${Date.now()}`,
    requestNumber,
    categoryLabel: body.categoryLabel,
    details: body.details,
    additionalNotes: body.additionalNotes || '',
    referenceFileName: body.referenceFileName || '',
    referenceImageData: body.referenceImageData || '',
    quantity: body.quantity,
    neededBy: body.neededBy || '',
    customerName: body.customerName,
    whatsappNumber: cleanPhone,
    whatsappConsent: body.whatsappConsent,
    quotedPrice: null,
    advancePaid: 0,
    status: 'New',
    createdAt: new Date().toISOString(),
  };

  store.customRequests.unshift(record);
  appendAuditLog(
    { email: 'customer@storefront', role: 'guest' },
    'CUSTOM_REQUEST_CREATED',
    'custom_request',
    record.requestNumber,
    `Custom request ${record.requestNumber} submitted by ${record.customerName}.`
  );
  saveDemoStore();

  return res.status(201).json({ success: true, customRequest: record });
});

router.post('/bookings', submissionLimiter, validate(bookingSchema), (req, res) => {
  const store = getDemoStore();
  const body = req.body;
  const cleanPhone = normalizePhone(body.whatsappNumber);
  if (cleanPhone.length < 10) {
    return res.status(400).json({ success: false, message: 'Valid 10-digit mobile number is required.' });
  }

  const blocked = store.blockedDates.find((b) => b.date === body.eventDate);
  if (blocked) {
    return res.status(400).json({
      success: false,
      message: `Selected date (${body.eventDate}) is unavailable: ${blocked.reason}.`,
    });
  }

  if (body.venueType === 'External venue' && !body.venueAddress.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Venue address is required for external Madurai venues.',
    });
  }

  const nextSeq = store.serviceBookings.length + 1;
  const bookingNumber = `SB-2612-${String(nextSeq).padStart(2, '0')}`;
  const record = {
    id: `book-${Date.now()}`,
    bookingNumber,
    serviceName: body.serviceName,
    eventDate: body.eventDate,
    timeSlot: body.timeSlot,
    peopleCount: body.peopleCount,
    venueType: body.venueType,
    venueAddress:
      body.venueAddress.trim() ||
      (body.venueType === 'MRCAS campus' ? 'MRCAS CDFT Studio, Madurai' : 'Madurai Venue'),
    customerName: body.customerName,
    whatsappNumber: cleanPhone,
    notes: body.notes || '',
    status: 'Pending',
    createdAt: new Date().toISOString(),
  };

  store.serviceBookings.unshift(record);
  appendAuditLog(
    { email: 'customer@storefront', role: 'guest' },
    'BOOKING_CREATED',
    'service_booking',
    record.bookingNumber,
    `Service booking ${record.bookingNumber} (${record.serviceName}) submitted by ${record.customerName}.`
  );
  saveDemoStore();

  return res.status(201).json({ success: true, booking: record });
});

router.post('/reviews', submissionLimiter, validate(reviewSchema), (req, res) => {
  const store = getDemoStore();
  const { productId, reviewerName, rating, text } = req.body;
  const review = {
    id: `rev-${Date.now()}`,
    productId,
    reviewerName,
    rating,
    text,
    approved: false,
    createdAt: new Date().toISOString(),
  };
  store.reviews.unshift(review);
  saveDemoStore();
  res.status(201).json({ success: true, review });
});

export default router;
