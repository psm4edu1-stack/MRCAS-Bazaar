import {pool} from '../store/postgres.js';
import {trackCodOrder} from '../store/codOrders.js';
import {shopperSession} from './customer.routes.js';
import { market } from '../store/market.js';
import { randomUUID } from 'node:crypto';
import { withCatalogue } from '../store/catalogue.js';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  blockPurchases,
  blockSubmissions,
  isPurchasesDisabled,
  isSubmissionsDisabled,
} from '../middleware/previewGuard.js';
import { orderTrackLimiter, submissionLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { appendAuditLog, getDemoStore, saveDemoStore } from '../store/demoStore.js';
import { pricingEvents, sellingProduct } from '../utils/productOffers.js';

const router = Router();

const couponValidateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotal: z.coerce.number().min(0),
});

const orderCreateSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  pickupOnCampus: z.literal(false).default(false),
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
  orderNumber: z.union([z.string().trim().min(4).max(30),z.string().trim().uuid()]),
  phone: z.string().trim().min(10).max(20),
});

const customRequestSchema = z.object({
  categoryLabel: z.string().trim().min(2).max(140),
  details: z.string().trim().min(4).max(1500),
  referenceFileName: z.literal('').optional().default(''),
  referenceImageData: z.literal('').optional().default(''),
  quantity: z.coerce.number().int().min(1).max(100).default(1),
  neededBy: z.union([z.literal(''),z.string().date().refine(date=>date>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'}))]).optional().default(''),
  customerName: z.string().trim().min(2).max(120),
  whatsappNumber: z.string().trim().min(10).max(20),
  additionalNotes: z.string().trim().max(500).optional().default(''),
  whatsappConsent: z.boolean().optional().default(true),
});

const bookingSchema = z.object({
  email:z.string().email().max(254).optional(),
  serviceName: z.string().trim().min(2).max(80),
  eventDate: z.string().date(),
  timeSlot: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  peopleCount: z.coerce.number().int().min(1).max(50).default(1),
  venueType: z.string().trim().min(2).max(60),
  venueAddress: z.string().trim().max(300).optional().default(''),
  customerName: z.string().trim().min(2).max(120),
  whatsappNumber: z.string().trim().min(10).max(20),
  notes: z.string().trim().max(1000).optional().default(''),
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

/**
 * Single server-side coupon resolver shared by the preview endpoint and order
 * creation. Coupon value, window, and usage caps are never trusted from client.
 */
function resolveCoupon(store, rawCode, subtotal) {
  if (!rawCode || !String(rawCode).trim()) {
    return { coupon: null, discountAmount: 0, error: null };
  }

  const code = String(rawCode).trim().toUpperCase();
  const coupon = store.coupons.find((c) => c.code.toUpperCase() === code && c.isActive);
  if (!coupon) {
    return { coupon: null, discountAmount: 0, error: 'Invalid or inactive coupon code.' };
  }

  const now = Date.now();
  if (coupon.validFrom && new Date(coupon.validFrom).getTime() > now) {
    return { coupon: null, discountAmount: 0, error: 'This coupon is not active yet.' };
  }
  if (coupon.validUntil && new Date(coupon.validUntil).getTime() < now) {
    return { coupon: null, discountAmount: 0, error: 'This coupon has expired.' };
  }
  if (coupon.maxUses && Number(coupon.usedCount || 0) >= Number(coupon.maxUses)) {
    return { coupon: null, discountAmount: 0, error: 'Coupon usage limit reached.' };
  }
  if (subtotal < Number(coupon.minOrderAmount || 0)) {
    return {
      coupon: null,
      discountAmount: 0,
      error: `Minimum order of ₹${coupon.minOrderAmount} required for code ${coupon.code}.`,
    };
  }

  const discountAmount =
    coupon.discountType === 'percent'
      ? Math.round((subtotal * Number(coupon.value)) / 100)
      : Math.min(subtotal, Number(coupon.value));

  return { coupon, discountAmount, error: null };
}

// Public invalidation only: no product or admin data is sent on this channel.
router.get('/pricing-events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  res.write(': connected\n\n');
  const notify = () => res.write('data: refresh\n\n');
  const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 25000);
  pricingEvents.on('change', notify);
  res.on('close', () => {
    clearInterval(heartbeat);
    pricingEvents.off('change', notify);
  });
});

const approvedMaker=m=>m.consentGiven===true && m.approved===true && m.status!=='archived';
function publicProduct(product,store){
  const result={...sellingProduct(product, Date.now(), store.offers)};
  if(!store.makers.some(m=>m.id===product.makerId && approvedMaker(m))){
    delete result.makerId;
    delete result.makerName;
    delete result.makerDept;
    delete result.makerDepartment;
  }
  return result;
}

function publicReview({ customerAuthId, shopperId, email, phone, whatsappNumber, ...review }) {
  return review;
}

router.get('/storefront', withCatalogue, (req, res, next) => {
  const store = req.catalogue;
  const purchasesDisabled = isPurchasesDisabled();
  const submissionsDisabled = isSubmissionsDisabled();
  res.json({
    success: true,
    dataMode: env.dataMode,
    isDemoOnly: !env.isSupabaseConfigured && env.allowDemo,
    previewFlags: {
      purchasesDisabled,
      submissionsDisabled,
    },
    categories: store.categories.filter((c) => c.isActive),
    products: store.products.filter((p) => p.status === 'active').map(p => publicProduct(p,store)),
    services: store.services.filter((s) => s.isActive),
    offers: store.offers.filter((o) => o.isActive),
    banners: store.banners.filter((b) => b.isActive),
    makers: store.makers.filter(approvedMaker).map(({id,name,photoUrl,department,bio,approved,consentGiven})=>({id,name,photoUrl,department,bio,approved,consentGiven})),
    reviews: store.reviews.filter((r) => r.approved).map(publicReview),
    blockedDates: store.blockedDates.map(({date})=>({date})),
    settings: {
      storeName: store.settings.storeName,
      collegeName: store.settings.collegeName,
      whatsappNumber: purchasesDisabled||submissionsDisabled?'':env.whatsappNumber || '',
      upiId: '',
      whatsappOrderingEnabled: !purchasesDisabled&&!submissionsDisabled&&Boolean(env.whatsappNumber),
      deliveryFee: store.settings.deliveryFee,
      campusPickupLabel: store.settings.campusPickupLabel,
    },
  });
});

router.get('/products', withCatalogue, (req, res, next) => {
  const store = req.catalogue;
  const { category, q, maker } = req.query;
  let items = store.products.filter((p) => p.status === 'active');

  items = items.map(p => publicProduct(p,store));
  if (category === 'offers') {
    items = items.filter(p => p.originalPrice != null);
  } else if (category) {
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
    dataMode: env.dataMode,
    products: items,
  });
});

router.get('/products/:slug', withCatalogue, (req, res, next) => {
  const store = req.catalogue;
  const product = store.products.find(
    (p) => p.slug === req.params.slug && p.status === 'active'
  );
  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found.' });
  }
  const reviews = store.reviews.filter((r) => r.productId === product.id && r.approved).map(publicReview);
  return res.json({ success: true, product: publicProduct(product,store), reviews });
});

if (env.dataMode === 'supabase') {
  router.post('/custom-requests',blockSubmissions,submissionLimiter,validate(customRequestSchema),(req,res)=>{
    const id=randomUUID();
    if (!/^\d{10}$/.test(req.body.whatsappNumber) ||
        (req.body.referenceImageData && !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(req.body.referenceImageData)))
      return res.status(400).json({message:'Check your phone number and reference image.'});
    const customRequest={...req.body,id,requestNumber:'CR-'+id,createdAt:new Date().toISOString(),
      quotedPrice:null,advancePaid:0,status:'New'};
    market().prepare('INSERT INTO design_requests VALUES (?,?)').run(id,JSON.stringify(customRequest));
    res.status(201).json({success:true,customRequest});
  });
}
// Order tracking works in PostgreSQL mode too when pool is configured.
router.post('/orders/track', blockPurchases, orderTrackLimiter, validate(orderTrackSchema), async (req, res, next) => {
  try {
    if (pool) {
      const matched = await trackCodOrder(pool, req.body.orderNumber, req.body.phone);
      if (!matched) {
        return res.status(404).json({
          success: false,
          message: 'No order found matching that Order ID and mobile number.',
        });
      }
      return res.set('Cache-Control', 'private, no-store').json({ success: true, order: matched });
    }
    return next();
  } catch (err) {
    return next(err);
  }
});

// Everything below needs local transaction data. Reject before any side effects.
router.use((req, res, next) => {
  if (env.dataMode === 'demo_store' || req.method !== 'POST') return next();
  return res.status(503).json({ success:false, message:'Submissions are unavailable in catalogue mode.' });
});

router.post('/coupons/validate', blockPurchases, validate(couponValidateSchema), (req, res) => {
  const store = getDemoStore();
  const { coupon, discountAmount, error } = resolveCoupon(
    store,
    req.body.code,
    Number(req.body.subtotal)
  );

  if (error) {
    return res.status(error.startsWith('Invalid') ? 404 : 400).json({
      success: false,
      message: error,
    });
  }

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

router.post('/orders', blockPurchases, (req,res,next)=>req.get('X-MRCAS')==='shop' ? shopperSession(req,res,next) : next(), submissionLimiter, validate(orderCreateSchema), withCatalogue, async (req, res, next) => {
  const store = req.catalogue;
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
  const orderTime = Date.now();
  for (const item of body.items) {
    const prod = store.products.find((p) => p.id === item.productId && p.status === 'active');
    if (!prod) {
      return res.status(400).json({
        success: false,
        message: `Product '${item.productId}' is unavailable.`,
      });
    }
    if (prod.type === 'ready' && Number(prod.stockQty) < item.qty) {
      return res.status(400).json({
        success: false,
        message: `Only ${prod.stockQty} available in stock for "${prod.name}".`,
      });
    }
    resolvedItems.push({
      productId: prod.id,
      name: prod.name,
      qty: item.qty,
      unitPrice: Number(sellingProduct(prod, orderTime, store.offers).price),
      selectedSize: item.selectedSize || prod.sizes?.[0] || '',
      selectedColour: item.selectedColour || prod.colours?.[0] || '',
      personalisationNote: item.personalisationNote || '',
    });
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + Math.round(i.unitPrice * 100) * i.qty, 0) / 100;
  const { coupon, discountAmount, error: couponError } = resolveCoupon(
    store,
    body.couponCode,
    subtotal
  );
  if (couponError) {
    return res.status(400).json({ success: false, message: couponError });
  }

  let appliedCoupon = '';
  if (coupon) {
    appliedCoupon = coupon.code;
  }

  const shippingFee = store.settings.deliveryFee;
  if (env.dataMode !== 'demo_store' || !Number.isFinite(shippingFee) || shippingFee < 0) {
    return res.status(503).json({success:false,message:'Delivery details will be announced soon'});
  }
  const total = Math.max(0, subtotal - discountAmount) + shippingFee;


  const newOrder = {
    ...(req.shopper ? {shopperId:req.shopper.id} : {}),
    id: `ord-${Date.now()}`,
    customerName: body.customerName,
    phone: cleanPhone,
    email: body.email || '',
    pickupOnCampus: body.pickupOnCampus,
    address: body.address,
    pincode: body.pincode,
    notes: body.notes || '',
    items: resolvedItems,
    subtotal,
    discountAmount,
    couponCode: appliedCoupon,
    shippingFee,
    total,
    channel: 'website',
    paymentMethod: 'COD',
    paymentStatus: 'COD pending',
    orderStatus: 'New',
    createdAt: new Date().toISOString(),
  };

  for (const item of resolvedItems) {
    const prod = store.products.find((p) => p.id === item.productId);
    if (prod && prod.type === 'ready') {
      prod.stockQty = Math.max(0, Number(prod.stockQty) - item.qty);
    }
  }

  if (coupon) coupon.usedCount = Number(coupon.usedCount || 0) + 1;
  newOrder.orderNumber = nextOrderNumber(store.orders);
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
    dataMode: env.dataMode,
    order: {...newOrder,shopperId:undefined},
  });
});

router.post('/orders/track', blockPurchases, orderTrackLimiter, validate(orderTrackSchema), (req, res) => {
  const store = getDemoStore();
  const cleanNum = req.body.orderNumber.toUpperCase();
  const cleanPhone = normalizePhone(req.body.phone);

  const matched = store.orders.find(
    (o) => !o.shopperId && o.orderNumber.toUpperCase() === cleanNum && normalizePhone(o.phone) === cleanPhone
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
      pickupOnCampus: matched.pickupOnCampus,
      items: matched.items.map(({name,qty,unitPrice})=>({name,qty,unitPrice})),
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

router.post('/custom-requests', blockSubmissions, submissionLimiter, validate(customRequestSchema), (req, res) => {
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

router.post('/bookings', blockSubmissions, shopperSession, (req,res,next)=>req.shopper ? next() :
  res.status(401).json({message:'Sign in to request a booking.'}), submissionLimiter, validate(bookingSchema), (req, res) => {
  const store = getDemoStore();
  const body = req.body;
  if (Date.parse(body.eventDate+'T'+body.timeSlot+':00+05:30')<=Date.now())
    return res.status(400).json({message:'Choose a future appointment.'});
  if (!store.services.some(s => s.isActive && s.name === body.serviceName))
    return res.status(400).json({ message:'Select an available service.' });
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

  if(store.serviceBookings.some(b=>b.status!=='Cancelled' && b.serviceName===body.serviceName &&
    b.eventDate===body.eventDate && b.timeSlot===body.timeSlot))
    return res.status(409).json({message:'That request already exists.'});
  const nextSeq = store.serviceBookings.length + 1;
  const bookingNumber = `SB-2612-${String(nextSeq).padStart(2, '0')}`;
  const record = {
    id: `book-${Date.now()}`,
    bookingNumber,
    shopperId:req.shopper.id,
    serviceName: body.serviceName,
    email: body.email,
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

router.post('/reviews', blockSubmissions, submissionLimiter, validate(reviewSchema), (req, res) => {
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
