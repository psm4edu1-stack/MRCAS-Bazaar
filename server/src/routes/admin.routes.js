import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ALL_ADMIN_ROLES, PERMISSIONS, ROLE_META } from '../config/roles.js';
import { authenticateAdmin } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  appendAuditLog,
  getDemoStore,
  hashPassword,
  resetDemoStore,
  saveDemoStore,
} from '../store/demoStore.js';

const router = Router();

// Every /admin/* endpoint requires verified authentication
router.use(authenticateAdmin);

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeCsv(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// =========================================================================
// 1. OVERVIEW DASHBOARD (Role-Specific Widgets)
// =========================================================================
router.get('/overview', requireRole(...PERMISSIONS.VIEW_OVERVIEW), (req, res) => {
  const store = getDemoStore();
  const role = req.admin.role;
  const canSeeRevenue = PERMISSIONS.VIEW_REVENUE.includes(role);
  const canSeeOrders = PERMISSIONS.VIEW_ORDERS.includes(role);
  const canSeeCustom = PERMISSIONS.VIEW_CUSTOM_ADVANCES.includes(role);
  const canSeeBookings = PERMISSIONS.MANAGE_BOOKINGS.includes(role);

  const validOrders = store.orders.filter((o) => o.orderStatus !== 'Cancelled');
  const totalRevenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const pendingOrdersCount = store.orders.filter(
    (o) => !['Delivered', 'Cancelled'].includes(o.orderStatus)
  ).length;
  const pendingPaymentCount = store.orders.filter((o) =>
    String(o.paymentStatus).toLowerCase().includes('pending')
  ).length;
  const pendingCustomCount = store.customRequests.filter(
    (r) => !['Delivered', 'Cancelled'].includes(r.status)
  ).length;
  const upcomingBookingsCount = store.serviceBookings.filter(
    (b) => b.status !== 'Cancelled'
  ).length;
  const lowStockProducts = store.products.filter(
    (p) => p.type === 'ready' && Number(p.stockQty) <= 5 && p.status === 'active'
  );
  const activeOffersCount = store.offers.filter((o) => o.isActive).length;

  const categoryBreakdown = store.categories.map((cat) => ({
    name: cat.name,
    productCount:
      cat.slug === 'services'
        ? store.services.length
        : store.products.filter((p) => p.category === cat.name && p.status === 'active').length,
  }));

  res.json({
    success: true,
    dataMode: env.isSupabaseConfigured ? 'supabase' : 'demo_store',
    kpis: {
      totalProducts: store.products.filter((p) => p.status !== 'archived').length,
      totalCategories: store.categories.filter((c) => c.isActive).length,
      totalOrders: canSeeOrders || role === 'marketing_admin' ? store.orders.length : null,
      totalRevenue: canSeeRevenue ? totalRevenue : null,
      pendingOrders: canSeeOrders ? pendingOrdersCount : null,
      pendingPayments: canSeeRevenue ? pendingPaymentCount : null,
      pendingCustomRequests: canSeeCustom ? pendingCustomCount : null,
      upcomingBookings: canSeeBookings ? upcomingBookingsCount : null,
      lowStockCount: lowStockProducts.length,
      activeOffers: activeOffersCount,
      pendingReviews: store.reviews.filter((r) => !r.approved).length,
    },
    lowStockProducts: lowStockProducts.map((p) => ({
      id: p.id,
      name: p.name,
      stockQty: p.stockQty,
      category: p.category,
    })),
    categoryBreakdown,
    recentOrders: canSeeOrders ? store.orders.slice(0, 5) : [],
    recentActivity: store.auditLogs.slice(0, 8),
  });
});

// =========================================================================
// 2. PRODUCTS, VARIANTS, PRICING, INVENTORY, MEDIA & SEO
// =========================================================================
router.get('/products', requireRole(...PERMISSIONS.VIEW_PRODUCTS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, products: store.products });
});

const productCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2),
  subcategory: z.string().trim().optional().default(''),
  price: z.coerce.number().min(0),
  type: z.enum(['ready', 'custom']).default('ready'),
  stockQty: z.coerce.number().int().min(0).default(0),
  leadTimeDays: z.coerce.number().int().min(0).default(3),
  sizes: z.array(z.string()).optional().default(['Standard']),
  colours: z.array(z.string()).optional().default(['Classic']),
  makerName: z.string().trim().optional().default('Priyadharshini S.'),
  photographerName: z.string().trim().optional().default('Aravindhan V.'),
  image: z.string().trim().optional().default('/images/hero-craft.svg'),
  images: z
    .array(z.object({ url: z.string(), alt: z.string() }))
    .optional()
    .default([]),
  videoUrl: z.string().optional().default(''),
  shortDescription: z.string().optional().default(''),
  longDescription: z.string().optional().default(''),
  careInstructions: z.string().optional().default('Handle gently and store in a clean dry place.'),
  seoTitle: z.string().optional().default(''),
  metaDescription: z.string().optional().default(''),
  bestseller: z.boolean().optional().default(false),
  customisable: z.boolean().optional().default(true),
  status: z.enum(['draft', 'active', 'archived']).optional().default('active'),
});

router.post(
  '/products',
  requireRole(...PERMISSIONS.CREATE_PRODUCT),
  validate(productCreateSchema),
  (req, res) => {
    const store = getDemoStore();
    const body = req.body;
    const cat = store.categories.find((c) => c.name === body.category);
    const maker = store.makers.find((m) => m.name === body.makerName);
    const id = `prod-${Date.now()}`;
    const slug = `${slugify(body.name)}-${String(Date.now()).slice(-4)}`;

    const newProduct = {
      id,
      slug,
      categorySlug: cat?.slug || 'others',
      makerId: maker?.id || 'maker-1',
      makerDept: 'CDFT',
      rating: 5.0,
      reviewCount: 0,
      ...body,
      images:
        body.images.length > 0
          ? body.images
          : [{ url: body.image || '/images/hero-craft.svg', alt: body.name }],
      seoTitle: body.seoTitle || `${body.name} | MRCAS Bazaar`,
      metaDescription: body.metaDescription || body.shortDescription || body.name,
    };

    store.products.unshift(newProduct);
    appendAuditLog(
      req.admin,
      'PRODUCT_CREATED',
      'product',
      newProduct.id,
      `Created product "${newProduct.name}" (₹${newProduct.price}).`
    );
    saveDemoStore();
    res.status(201).json({ success: true, product: newProduct });
  }
);

router.patch('/products/:id', requireRole(...PERMISSIONS.EDIT_PRODUCT_CORE), (req, res) => {
  const store = getDemoStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  const allowedKeys = [
    'name',
    'category',
    'subcategory',
    'price',
    'type',
    'stockQty',
    'leadTimeDays',
    'sizes',
    'colours',
    'makerName',
    'shortDescription',
    'longDescription',
    'careInstructions',
    'customisable',
    'status',
    'bestseller',
    'image',
  ];

  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      product[key] = req.body[key];
    }
  }
  if (req.body.category) {
    const cat = store.categories.find((c) => c.name === req.body.category);
    if (cat) product.categorySlug = cat.slug;
  }
  if (req.body.price !== undefined) product.price = Number(req.body.price);
  if (req.body.stockQty !== undefined) product.stockQty = Math.max(0, Number(req.body.stockQty));

  appendAuditLog(
    req.admin,
    'PRODUCT_UPDATED',
    'product',
    product.id,
    `Updated product "${product.name}".`
  );
  saveDemoStore();
  return res.json({ success: true, product });
});

router.patch('/products/:id/stock', requireRole(...PERMISSIONS.MANAGE_INVENTORY), (req, res) => {
  const store = getDemoStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  const nextQty = Math.max(0, Number(req.body.stockQty));
  if (!Number.isFinite(nextQty)) {
    return res.status(400).json({ success: false, message: 'Valid stock quantity is required.' });
  }
  product.stockQty = nextQty;
  appendAuditLog(
    req.admin,
    'STOCK_UPDATED',
    'product',
    product.id,
    `Updated stock for "${product.name}" to ${nextQty}.`
  );
  saveDemoStore();
  return res.json({ success: true, product });
});

router.patch('/products/:id/pricing', requireRole(...PERMISSIONS.MANAGE_PRICING), (req, res) => {
  const store = getDemoStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  const nextPrice = Number(req.body.price);
  if (!Number.isFinite(nextPrice) || nextPrice < 0) {
    return res.status(400).json({ success: false, message: 'Valid non-negative price required.' });
  }
  product.price = nextPrice;
  appendAuditLog(
    req.admin,
    'PRICE_UPDATED',
    'product',
    product.id,
    `Updated price for "${product.name}" to ₹${nextPrice}.`
  );
  saveDemoStore();
  return res.json({ success: true, product });
});

// VisCom Media Management (cannot touch price, stock, or orders)
router.patch('/products/:id/media', requireRole(...PERMISSIONS.MANAGE_MEDIA), (req, res) => {
  const store = getDemoStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

  if (req.body.image !== undefined) product.image = String(req.body.image);
  if (Array.isArray(req.body.images)) product.images = req.body.images;
  if (req.body.videoUrl !== undefined) product.videoUrl = String(req.body.videoUrl);
  if (req.body.photographerName !== undefined) {
    product.photographerName = String(req.body.photographerName);
  }

  appendAuditLog(
    req.admin,
    'MEDIA_UPDATED',
    'product',
    product.id,
    `Updated product photography/alt-text for "${product.name}".`
  );
  saveDemoStore();
  return res.json({ success: true, product });
});

// Marketing SEO & Bestseller Management (cannot touch price or stock)
router.patch(
  '/products/:id/seo',
  requireRole(...PERMISSIONS.MANAGE_SEO_BESTSELLER),
  (req, res) => {
    const store = getDemoStore();
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    if (req.body.seoTitle !== undefined) product.seoTitle = String(req.body.seoTitle);
    if (req.body.metaDescription !== undefined) {
      product.metaDescription = String(req.body.metaDescription);
    }
    if (req.body.slug !== undefined && req.body.slug.trim()) {
      product.slug = slugify(req.body.slug);
    }
    if (req.body.bestseller !== undefined) {
      product.bestseller = Boolean(req.body.bestseller);
    }

    appendAuditLog(
      req.admin,
      'SEO_UPDATED',
      'product',
      product.id,
      `Updated SEO / Bestseller settings for "${product.name}".`
    );
    saveDemoStore();
    return res.json({ success: true, product });
  }
);

router.delete('/products/:id', requireRole(...PERMISSIONS.DELETE_PRODUCT), (req, res) => {
  const store = getDemoStore();
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Product not found.' });
  const [removed] = store.products.splice(idx, 1);
  appendAuditLog(
    req.admin,
    'PRODUCT_DELETED',
    'product',
    removed.id,
    `Deleted product "${removed.name}".`
  );
  saveDemoStore();
  return res.json({ success: true, message: 'Product deleted.' });
});

// =========================================================================
// 3. CATEGORIES
// =========================================================================
router.get('/categories', requireRole(...PERMISSIONS.VIEW_PRODUCTS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, categories: store.categories });
});

router.post('/categories', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), (req, res) => {
  const store = getDemoStore();
  const { name, tagline = '', description = '', subcategories = [] } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ success: false, message: 'Category name is required.' });
  }
  const cat = {
    id: `cat-${Date.now()}`,
    name: name.trim(),
    slug: slugify(name),
    tagline,
    description,
    image: '/images/hero-craft.svg',
    subcategories: Array.isArray(subcategories) ? subcategories : [],
    isActive: true,
    sortOrder: store.categories.length + 1,
  };
  store.categories.push(cat);
  appendAuditLog(req.admin, 'CATEGORY_CREATED', 'category', cat.id, `Created category "${cat.name}".`);
  saveDemoStore();
  return res.status(201).json({ success: true, category: cat });
});

router.patch('/categories/:id', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), (req, res) => {
  const store = getDemoStore();
  const cat = store.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ success: false, message: 'Category not found.' });
  if (req.body.name !== undefined) cat.name = String(req.body.name);
  if (req.body.tagline !== undefined) cat.tagline = String(req.body.tagline);
  if (req.body.description !== undefined) cat.description = String(req.body.description);
  if (Array.isArray(req.body.subcategories)) cat.subcategories = req.body.subcategories;
  if (req.body.isActive !== undefined) cat.isActive = Boolean(req.body.isActive);
  saveDemoStore();
  return res.json({ success: true, category: cat });
});

// =========================================================================
// 4. OFFERS MANAGEMENT (Syncs live to Customer Homepage Offers Carousel)
// =========================================================================
router.get(
  '/offers',
  requireRole('super_admin', 'marketing_admin', 'accounts_admin', 'cdft_admin'),
  (req, res) => {
    const store = getDemoStore();
    res.json({ success: true, offers: store.offers });
  }
);

router.post('/offers', requireRole(...PERMISSIONS.MANAGE_OFFERS), (req, res) => {
  const store = getDemoStore();
  const {
    badge = 'Special Offer',
    title,
    subtitle = '',
    discountType = 'percent',
    discountValue = 10,
    startDate = '',
    endDate = '',
    to = '/shop',
    image = '/images/kundan-bangles.svg',
    isActive = true,
  } = req.body;

  if (!title?.trim()) {
    return res.status(400).json({ success: false, message: 'Offer title is required.' });
  }
  const offer = {
    id: `offer-${Date.now()}`,
    badge,
    title: title.trim(),
    subtitle,
    discountType,
    discountValue: Number(discountValue) || 0,
    startDate,
    endDate,
    isActive: Boolean(isActive),
    cta: 'Shop Offer',
    to,
    image,
    accent: 'from-navy-900 to-navy-800',
  };
  store.offers.unshift(offer);
  appendAuditLog(req.admin, 'OFFER_CREATED', 'offer', offer.id, `Created offer "${offer.title}".`);
  saveDemoStore();
  return res.status(201).json({ success: true, offer });
});

router.patch('/offers/:id', requireRole(...PERMISSIONS.MANAGE_OFFERS), (req, res) => {
  const store = getDemoStore();
  const offer = store.offers.find((o) => o.id === req.params.id);
  if (!offer) return res.status(404).json({ success: false, message: 'Offer not found.' });
  Object.assign(offer, {
    badge: req.body.badge ?? offer.badge,
    title: req.body.title ?? offer.title,
    subtitle: req.body.subtitle ?? offer.subtitle,
    discountType: req.body.discountType ?? offer.discountType,
    discountValue:
      req.body.discountValue !== undefined ? Number(req.body.discountValue) : offer.discountValue,
    startDate: req.body.startDate ?? offer.startDate,
    endDate: req.body.endDate ?? offer.endDate,
    to: req.body.to ?? offer.to,
    image: req.body.image ?? offer.image,
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : offer.isActive,
  });
  appendAuditLog(req.admin, 'OFFER_UPDATED', 'offer', offer.id, `Updated offer "${offer.title}".`);
  saveDemoStore();
  return res.json({ success: true, offer });
});

router.delete('/offers/:id', requireRole(...PERMISSIONS.MANAGE_OFFERS), (req, res) => {
  const store = getDemoStore();
  const idx = store.offers.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Offer not found.' });
  const [removed] = store.offers.splice(idx, 1);
  saveDemoStore();
  return res.json({ success: true, removed });
});

// =========================================================================
// 5. ORDERS (Fulfilment vs. Payment Role Separation + CSV Export)
// =========================================================================
router.get('/orders', requireRole(...PERMISSIONS.VIEW_ORDERS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, orders: store.orders });
});

router.patch(
  '/orders/:id/fulfilment',
  requireRole(...PERMISSIONS.UPDATE_ORDER_FULFILMENT),
  (req, res) => {
    const store = getDemoStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const validStatuses = [
      'New',
      'Confirmed',
      'Packed',
      'Ready for pick-up',
      'Shipped',
      'Delivered',
      'Cancelled',
    ];
    if (!validStatuses.includes(req.body.orderStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid fulfilment status.' });
    }
    order.orderStatus = req.body.orderStatus;
    appendAuditLog(
      req.admin,
      'ORDER_FULFILMENT_UPDATED',
      'order',
      order.orderNumber,
      `Order ${order.orderNumber} status updated to "${order.orderStatus}".`
    );
    saveDemoStore();
    return res.json({ success: true, order });
  }
);

router.patch(
  '/orders/:id/payment',
  requireRole(...PERMISSIONS.UPDATE_ORDER_PAYMENT),
  (req, res) => {
    const store = getDemoStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const validPayments = ['Pending Verification (Demo)', 'Paid (Demo)', 'Refunded'];
    if (!validPayments.includes(req.body.paymentStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid payment status.' });
    }
    order.paymentStatus = req.body.paymentStatus;
    appendAuditLog(
      req.admin,
      'ORDER_PAYMENT_UPDATED',
      'order',
      order.orderNumber,
      `Order ${order.orderNumber} payment updated to "${order.paymentStatus}".`
    );
    saveDemoStore();
    return res.json({ success: true, order });
  }
);

router.get(
  '/orders/export/csv',
  requireRole(...PERMISSIONS.EXPORT_FINANCIAL_CSV),
  (req, res) => {
    const store = getDemoStore();
    const header = [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'Delivery Mode',
      'Subtotal',
      'Discount',
      'Shipping',
      'Total',
      'Payment Status',
      'Order Status',
    ].join(',');
    const rows = store.orders.map((o) =>
      [
        o.orderNumber,
        o.createdAt,
        o.customerName,
        o.phone,
        o.pickupOnCampus ? 'Campus Pick-up' : 'Delivery',
        o.subtotal,
        o.discountAmount || 0,
        o.shippingFee,
        o.total,
        o.paymentStatus,
        o.orderStatus,
      ]
        .map(escapeCsv)
        .join(',')
    );

    appendAuditLog(
      req.admin,
      'CSV_EXPORTED',
      'report',
      'orders',
      `Exported ${store.orders.length} orders to CSV.`
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mrcas-bazaar-orders.csv"');
    res.send([header, ...rows].join('\n'));
  }
);

// =========================================================================
// 6. CUSTOM REQUESTS
// =========================================================================
router.get('/custom-requests', requireRole(...PERMISSIONS.VIEW_CUSTOM_ADVANCES), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, customRequests: store.customRequests });
});

router.patch(
  '/custom-requests/:id',
  requireRole('super_admin', 'cdft_admin', 'accounts_admin'),
  (req, res) => {
    const store = getDemoStore();
    const item = store.customRequests.find((r) => r.id === req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Custom request not found.' });

    if (req.admin.role === 'accounts_admin') {
      // Accounts can only track advance payments
      if (req.body.advancePaid !== undefined) {
        item.advancePaid = Number(req.body.advancePaid) || 0;
      }
      if (req.body.status === 'Advance Paid') {
        item.status = 'Advance Paid';
      }
    } else {
      if (req.body.quotedPrice !== undefined) {
        item.quotedPrice = req.body.quotedPrice === '' ? null : Number(req.body.quotedPrice);
      }
      if (req.body.advancePaid !== undefined) item.advancePaid = Number(req.body.advancePaid) || 0;
      if (req.body.status !== undefined) item.status = String(req.body.status);
    }

    appendAuditLog(
      req.admin,
      'CUSTOM_REQUEST_UPDATED',
      'custom_request',
      item.requestNumber,
      `Updated custom request ${item.requestNumber} (${item.status}).`
    );
    saveDemoStore();
    return res.json({ success: true, customRequest: item });
  }
);

// =========================================================================
// 7. SERVICE BOOKINGS, SERVICE PRICING & BLOCKED DATES
// =========================================================================
router.get('/bookings', requireRole(...PERMISSIONS.MANAGE_BOOKINGS), (req, res) => {
  const store = getDemoStore();
  res.json({
    success: true,
    bookings: store.serviceBookings,
    services: store.services,
    blockedDates: store.blockedDates,
  });
});

router.patch('/bookings/:id', requireRole(...PERMISSIONS.MANAGE_BOOKINGS), (req, res) => {
  const store = getDemoStore();
  const booking = store.serviceBookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
  if (req.body.status !== undefined) booking.status = String(req.body.status);
  if (req.body.eventDate !== undefined) booking.eventDate = String(req.body.eventDate);
  if (req.body.timeSlot !== undefined) booking.timeSlot = String(req.body.timeSlot);
  appendAuditLog(
    req.admin,
    'BOOKING_UPDATED',
    'service_booking',
    booking.bookingNumber,
    `Updated booking ${booking.bookingNumber} status to "${booking.status}".`
  );
  saveDemoStore();
  return res.json({ success: true, booking });
});

router.patch('/services/:id/price', requireRole(...PERMISSIONS.MANAGE_SERVICE_PRICING), (req, res) => {
  const store = getDemoStore();
  const srv = store.services.find((s) => s.id === req.params.id);
  if (!srv) return res.status(404).json({ success: false, message: 'Service not found.' });
  const price = req.body.startingPrice === null || req.body.startingPrice === '' ? null : Number(req.body.startingPrice);
  srv.startingPrice = price;
  srv.pricePlaceholder =
    price !== null && Number.isFinite(price)
      ? `Starting from ₹${price}`
      : req.body.pricePlaceholder || 'Starting price: ₹ [TBD — Price Pending Confirmation]';
  saveDemoStore();
  return res.json({ success: true, service: srv });
});

router.post('/blocked-dates', requireRole(...PERMISSIONS.MANAGE_BLOCKED_DATES), (req, res) => {
  const store = getDemoStore();
  const { date, reason } = req.body;
  if (!date || !reason?.trim()) {
    return res.status(400).json({ success: false, message: 'Date and reason are required.' });
  }
  if (store.blockedDates.some((d) => d.date === date)) {
    return res.status(400).json({ success: false, message: 'Date is already blocked.' });
  }
  const entry = { id: `blk-${Date.now()}`, date, reason: reason.trim() };
  store.blockedDates.push(entry);
  saveDemoStore();
  return res.status(201).json({ success: true, blockedDate: entry });
});

router.delete('/blocked-dates/:id', requireRole(...PERMISSIONS.MANAGE_BLOCKED_DATES), (req, res) => {
  const store = getDemoStore();
  const idx = store.blockedDates.findIndex((d) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Blocked date not found.' });
  store.blockedDates.splice(idx, 1);
  saveDemoStore();
  return res.json({ success: true });
});

// =========================================================================
// 8. MAKERS, BANNERS, COUPONS, REVIEWS, CUSTOMERS, REPORTS
// =========================================================================
router.get('/makers', requireRole(...PERMISSIONS.VIEW_PRODUCTS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, makers: store.makers });
});

router.post('/makers', requireRole('super_admin', 'cdft_admin'), (req, res) => {
  const store = getDemoStore();
  const { name, department = 'CDFT', year = 'III B.Sc. CDFT', bio = '', specialty = '' } = req.body;
  if (!name?.trim()) return res.status(400).json({ success: false, message: 'Maker name is required.' });
  const maker = {
    id: `maker-${Date.now()}`,
    name: name.trim(),
    department,
    year,
    bio,
    specialty,
    photoUrl: '',
    consentGiven: true,
    status: 'active',
    avatarBg: 'bg-navy-800',
  };
  store.makers.push(maker);
  saveDemoStore();
  return res.status(201).json({ success: true, maker });
});

router.patch('/makers/:id', requireRole(...PERMISSIONS.MANAGE_MAKERS), (req, res) => {
  const store = getDemoStore();
  const maker = store.makers.find((m) => m.id === req.params.id);
  if (!maker) return res.status(404).json({ success: false, message: 'Maker not found.' });

  if (req.admin.role === 'viscom_admin') {
    if (req.body.photoUrl !== undefined) maker.photoUrl = String(req.body.photoUrl);
  } else {
    if (req.body.name !== undefined) maker.name = String(req.body.name);
    if (req.body.bio !== undefined) maker.bio = String(req.body.bio);
    if (req.body.consentGiven !== undefined) maker.consentGiven = Boolean(req.body.consentGiven);
    if (req.body.status !== undefined) maker.status = String(req.body.status);
    if (req.body.photoUrl !== undefined) maker.photoUrl = String(req.body.photoUrl);
  }
  saveDemoStore();
  return res.json({ success: true, maker });
});

router.get('/banners', requireRole('super_admin', 'marketing_admin', 'viscom_admin'), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, banners: store.banners });
});

router.post('/banners', requireRole(...PERMISSIONS.MANAGE_BANNERS), (req, res) => {
  const store = getDemoStore();
  const { title, subtitle = '', imageUrl = '/images/hero-craft.svg', altText = '', placement = 'promo' } = req.body;
  if (!title?.trim()) return res.status(400).json({ success: false, message: 'Banner title required.' });
  const banner = {
    id: `ban-${Date.now()}`,
    title: title.trim(),
    subtitle,
    imageUrl,
    altText: altText || title.trim(),
    placement,
    isActive: true,
  };
  store.banners.unshift(banner);
  saveDemoStore();
  return res.status(201).json({ success: true, banner });
});

router.patch('/banners/:id', requireRole(...PERMISSIONS.MANAGE_BANNERS), (req, res) => {
  const store = getDemoStore();
  const banner = store.banners.find((b) => b.id === req.params.id);
  if (!banner) return res.status(404).json({ success: false, message: 'Banner not found.' });
  if (req.body.imageUrl !== undefined) banner.imageUrl = String(req.body.imageUrl);
  if (req.body.altText !== undefined) banner.altText = String(req.body.altText);
  if (req.admin.role !== 'viscom_admin') {
    if (req.body.title !== undefined) banner.title = String(req.body.title);
    if (req.body.subtitle !== undefined) banner.subtitle = String(req.body.subtitle);
    if (req.body.isActive !== undefined) banner.isActive = Boolean(req.body.isActive);
  }
  saveDemoStore();
  return res.json({ success: true, banner });
});

router.get('/coupons', requireRole(...PERMISSIONS.VIEW_COUPON_STATS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, coupons: store.coupons });
});

router.post('/coupons', requireRole(...PERMISSIONS.MANAGE_COUPONS), (req, res) => {
  const store = getDemoStore();
  const { code, discountType = 'percent', value, minOrderAmount = 0, maxUses = 100 } = req.body;
  if (!code?.trim() || Number(value) <= 0) {
    return res.status(400).json({ success: false, message: 'Valid coupon code and discount value required.' });
  }
  const coupon = {
    id: `cpn-${Date.now()}`,
    code: code.trim().toUpperCase(),
    discountType,
    value: Number(value),
    minOrderAmount: Number(minOrderAmount) || 0,
    usedCount: 0,
    maxUses: Number(maxUses) || 100,
    isActive: true,
  };
  store.coupons.unshift(coupon);
  saveDemoStore();
  return res.status(201).json({ success: true, coupon });
});

router.patch('/coupons/:id', requireRole(...PERMISSIONS.MANAGE_COUPONS), (req, res) => {
  const store = getDemoStore();
  const cpn = store.coupons.find((c) => c.id === req.params.id);
  if (!cpn) return res.status(404).json({ success: false, message: 'Coupon not found.' });
  if (req.body.isActive !== undefined) cpn.isActive = Boolean(req.body.isActive);
  saveDemoStore();
  return res.json({ success: true, coupon: cpn });
});

router.get('/reviews', requireRole(...PERMISSIONS.MODERATE_REVIEWS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, reviews: store.reviews });
});

router.patch('/reviews/:id', requireRole(...PERMISSIONS.MODERATE_REVIEWS), (req, res) => {
  const store = getDemoStore();
  const rev = store.reviews.find((r) => r.id === req.params.id);
  if (!rev) return res.status(404).json({ success: false, message: 'Review not found.' });
  if (req.body.approved !== undefined) rev.approved = Boolean(req.body.approved);
  saveDemoStore();
  return res.json({ success: true, review: rev });
});

router.delete('/reviews/:id', requireRole(...PERMISSIONS.MODERATE_REVIEWS), (req, res) => {
  const store = getDemoStore();
  const idx = store.reviews.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Review not found.' });
  store.reviews.splice(idx, 1);
  saveDemoStore();
  return res.json({ success: true });
});

router.get(
  '/customers',
  requireRole('super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'),
  (req, res) => {
    const store = getDemoStore();
    const byPhone = new Map();

    for (const ord of store.orders) {
      const existing = byPhone.get(ord.phone) || {
        phone: ord.phone,
        name: ord.customerName,
        email: ord.email || '',
        ordersCount: 0,
        totalSpent: 0,
        pickupCount: 0,
        deliveryCount: 0,
      };
      existing.ordersCount += 1;
      existing.totalSpent += Number(ord.total || 0);
      if (ord.pickupOnCampus) existing.pickupCount += 1;
      else existing.deliveryCount += 1;
      byPhone.set(ord.phone, existing);
    }

    const list = Array.from(byPhone.values());
    if (req.admin.role === 'marketing_admin') {
      // Anonymised customer statistics only for Marketing
      return res.json({
        success: true,
        anonymised: true,
        stats: {
          uniqueCustomers: list.length,
          repeatCustomers: list.filter((c) => c.ordersCount > 1).length,
          campusPickupOrders: store.orders.filter((o) => o.pickupOnCampus).length,
          deliveryOrders: store.orders.filter((o) => !o.pickupOnCampus).length,
        },
        customers: [],
      });
    }

    return res.json({
      success: true,
      anonymised: false,
      customers: list,
    });
  }
);

router.get('/reports', requireRole(...PERMISSIONS.VIEW_REPORTS), (req, res) => {
  const store = getDemoStore();
  const canSeeFinancials = PERMISSIONS.VIEW_REVENUE.includes(req.admin.role);

  const byCategory = store.categories.map((cat) => {
    const prodCount =
      cat.slug === 'services'
        ? store.services.length
        : store.products.filter((p) => p.category === cat.name).length;

    let unitsSold = 0;
    let categoryRevenue = 0;
    for (const ord of store.orders) {
      if (ord.orderStatus === 'Cancelled') continue;
      for (const item of ord.items) {
        const p = store.products.find((pr) => pr.id === item.productId);
        if (p?.category === cat.name) {
          unitsSold += item.qty;
          categoryRevenue += item.unitPrice * item.qty;
        }
      }
    }

    return {
      category: cat.name,
      prodCount,
      unitsSold,
      revenue: canSeeFinancials ? categoryRevenue : null,
    };
  });

  const validOrders = store.orders.filter((o) => o.orderStatus !== 'Cancelled');
  const paidOrders = validOrders.filter((o) => String(o.paymentStatus).includes('Paid'));

  res.json({
    success: true,
    canSeeFinancials,
    summary: {
      totalOrders: store.orders.length,
      paidOrders: canSeeFinancials ? paidOrders.length : null,
      grossRevenue: canSeeFinancials
        ? validOrders.reduce((s, o) => s + Number(o.total || 0), 0)
        : null,
      collectedRevenue: canSeeFinancials
        ? paidOrders.reduce((s, o) => s + Number(o.total || 0), 0)
        : null,
      customRequestsCount: store.customRequests.length,
      serviceBookingsCount: store.serviceBookings.length,
    },
    byCategory,
  });
});

// =========================================================================
// 9. USERS & ROLES, SETTINGS, AUDIT LOGS, DEMO RESET (Super Admin / Accounts)
// =========================================================================
router.get('/users', requireRole(...PERMISSIONS.MANAGE_USERS), (req, res) => {
  const store = getDemoStore();
  const users = store.adminUsers.map(({ passwordHash, ...safe }) => ({
    ...safe,
    roleLabel: ROLE_META[safe.role]?.label || safe.role,
  }));
  res.json({ success: true, users, roleMeta: ROLE_META });
});

router.post('/users', requireRole(...PERMISSIONS.MANAGE_USERS), (req, res) => {
  const store = getDemoStore();
  const { fullName, email, password, department, role } = req.body;
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Full name, valid email, and password (min 6 chars) are required.',
    });
  }
  if (!ALL_ADMIN_ROLES.includes(role)) {
    return res.status(400).json({ success: false, message: 'Invalid administrator role.' });
  }
  const normalized = email.trim().toLowerCase();
  if (store.adminUsers.some((u) => u.email.toLowerCase() === normalized)) {
    return res.status(409).json({ success: false, message: 'Email is already registered.' });
  }

  const created = {
    id: `adm-${Date.now()}`,
    fullName: fullName.trim(),
    email: normalized,
    passwordHash: hashPassword(password),
    department: department || ROLE_META[role].department,
    role,
    isActive: true,
    isDemo: !env.isSupabaseConfigured,
  };
  store.adminUsers.push(created);
  appendAuditLog(
    req.admin,
    'ADMIN_USER_CREATED',
    'admin_user',
    created.id,
    `Created admin "${created.email}" with role "${created.role}".`
  );
  saveDemoStore();

  const { passwordHash, ...safe } = created;
  return res.status(201).json({ success: true, user: safe });
});

router.patch('/users/:id', requireRole(...PERMISSIONS.MANAGE_USERS), (req, res) => {
  const store = getDemoStore();
  const user = store.adminUsers.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'Admin user not found.' });

  if (req.body.role !== undefined) {
    if (!ALL_ADMIN_ROLES.includes(req.body.role)) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    user.role = req.body.role;
    user.department = req.body.department || ROLE_META[req.body.role].department;
  }
  if (req.body.isActive !== undefined) {
    if (user.id === req.admin.id && req.body.isActive === false) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
    }
    user.isActive = Boolean(req.body.isActive);
  }
  appendAuditLog(
    req.admin,
    'ADMIN_USER_UPDATED',
    'admin_user',
    user.id,
    `Updated "${user.email}" (role=${user.role}, active=${user.isActive}).`
  );
  saveDemoStore();
  const { passwordHash, ...safe } = user;
  return res.json({ success: true, user: safe });
});

router.get('/settings', requireRole(...PERMISSIONS.MANAGE_SETTINGS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, settings: store.settings });
});

router.patch('/settings', requireRole(...PERMISSIONS.MANAGE_SETTINGS), (req, res) => {
  const store = getDemoStore();
  Object.assign(store.settings, {
    storeName: req.body.storeName ?? store.settings.storeName,
    whatsappNumber: req.body.whatsappNumber ?? store.settings.whatsappNumber,
    upiId: req.body.upiId ?? store.settings.upiId,
    deliveryFee:
      req.body.deliveryFee !== undefined ? Number(req.body.deliveryFee) : store.settings.deliveryFee,
    campusPickupLabel: req.body.campusPickupLabel ?? store.settings.campusPickupLabel,
  });
  appendAuditLog(req.admin, 'SETTINGS_UPDATED', 'settings', 'global', 'Updated store settings.');
  saveDemoStore();
  res.json({ success: true, settings: store.settings });
});

router.get('/audit-logs', requireRole(...PERMISSIONS.VIEW_AUDIT_LOGS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, auditLogs: store.auditLogs });
});

router.post('/demo-reset', requireRole('super_admin'), (req, res) => {
  if (env.isSupabaseConfigured) {
    return res.status(400).json({
      success: false,
      message: 'Demo reset is disabled when running against live Supabase.',
    });
  }
  const fresh = resetDemoStore();
  return res.json({
    success: true,
    message: 'Demo data store restored to initial sample state.',
    ordersCount: fresh.orders.length,
    productsCount: fresh.products.length,
  });
});

export default router;
