import {adminReviews} from './reviews.js';
import {categorySales,customerStats,summary} from '../store/adminMetrics.js';
import {supabaseAdmin} from '../config/supabase.js';
import {adminOrders,changeCod,recordWhatsAppOrder} from '../store/codOrders.js';
import {approvedPolicy} from '../store/delivery.js';
import {pool,schedule,transaction} from '../store/postgres.js';
import {appointment,handler} from './cloudCustomer.js';
const cloudBookings=async()=> (await pool.query("SELECT data FROM bazaar.appointments ORDER BY data->>'createdAt' DESC")).rows.map(row=>row.data);
import { saveAppointment, allowedBookingChange } from '../store/slots.js';
import { market, services, blockedDates, appointments } from '../store/market.js';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { upload, gallery, cleanup } from '../store/productPhotos.js';
import { pricingEvents } from '../utils/productOffers.js';
import productsRouter from './products.js';
import { adminCatalogue, categoryAction, referenceData } from '../store/catalogue.js';
import { env } from '../config/env.js';
import { ALL_ADMIN_ROLES, PERMISSIONS, ROLE_META } from '../config/roles.js';
import { authenticateAdmin } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';
import { blockPurchases, blockSubmissions, isPurchasesDisabled, isSubmissionsDisabled } from '../middleware/previewGuard.js';
import { validate } from '../middleware/validate.js';
import {
  bannerCreateSchema,
  bannerUpdateSchema,
  blockedDateCreateSchema,
  bookingUpdateSchema,
  categoryCreateSchema,
  categoryId,
  reassignSchema,
  categoryUpdateSchema,
  couponCreateSchema,
  couponUpdateSchema,
  customRequestUpdateSchema,
  fulfilmentUpdateSchema,
  makerCreateSchema,
  makerUpdateSchema,
  offerCreateSchema,
  offerUpdateSchema,
  paymentUpdateSchema,
  servicePriceUpdateSchema,
  serviceSchema,
  serviceId,
  serviceUpdateSchema,
  settingsUpdateSchema,
  deliveryDraftSchema,
  userCreateSchema,
  userUpdateSchema,
} from './admin.schemas.js';
import {
  appendAuditLog,
  getDemoStore as loadDemoStore,
  hashPassword,
  resetDemoStore,
  saveDemoStore,
} from '../store/demoStore.js';

const router = Router();

// Every /admin/* endpoint requires verified authentication
router.use(authenticateAdmin);

// Keep each route's authentication and role checks ahead of its storage access.
function getDemoStore() {
  if (env.dataMode !== 'demo_store') {
    throw Object.assign(new Error('This feature requires local demo mode.'), { status: 503 });
  }
  return loadDemoStore();
}

function checkId(schema) {
  return (req,res,next) => schema.safeParse(req.params.id).success
    ? next() : res.status(400).json({ success:false, message:'Invalid resource ID.' });
}

function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function escapeCsv(val) {
  const text = String(val ?? '').replace(/[\r\n\t]/g, ' ');
  const prefix = /^[\s\p{Cc}\p{Cf}]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(text) ? "'" : '';
  return '"' + prefix + text.replaceAll('"', '""') + '"';
}

// =========================================================================
// 1. OVERVIEW DASHBOARD (Role-Specific Widgets)
// =========================================================================
router.get('/overview', requireRole(...PERMISSIONS.VIEW_OVERVIEW), adminCatalogue, handler(async (req, res) => {
  const store = req.catalogue;
  const role = req.admin.role;
  const canSeeRevenue = PERMISSIONS.VIEW_REVENUE.includes(role);
  const canSeeOrders = PERMISSIONS.VIEW_ORDERS.includes(role);
  const canSeeCustom = PERMISSIONS.VIEW_CUSTOM_ADVANCES.includes(role);
  const canSeeBookings = PERMISSIONS.MANAGE_BOOKINGS.includes(role);

  const catalogueOnly = env.dataMode === 'supabase';
  const metrics=pool&&PERMISSIONS.VIEW_REPORTS.includes(role)?await summary(pool,role):null;
  const { orders = [], customRequests = [], serviceBookings = [], services = [], offers = [] } = store;
  const validOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
  const totalRevenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const pendingOrdersCount = orders.filter(
    (o) => !['Delivered', 'Cancelled'].includes(o.orderStatus)
  ).length;
  const pendingPaymentCount = orders.filter((o) =>
    String(o.paymentStatus).toLowerCase().includes('pending')
  ).length;
  const pendingCustomCount = customRequests.filter(
    (r) => !['Delivered', 'Cancelled'].includes(r.status)
  ).length;
  const upcomingBookingsCount = serviceBookings.filter(
    (b) => b.status !== 'Cancelled'
  ).length;
  const lowStockProducts = store.products.filter(
    (p) => p.type === 'ready' && Number(p.stockQty) <= (p.lowStockThreshold ?? 5) && p.status === 'active'
  );
  const activeOffersCount = offers.filter((o) => o.isActive).length;

  const categoryBreakdown = store.categories.map((cat) => ({
    name: cat.name,
    productCount:
      !catalogueOnly && cat.slug === 'services'
        ? services.length
        : store.products.filter((p) => p.category === cat.name && p.status === 'active').length,
  }));

  res.json({
    success: true,
    dataMode: env.dataMode,
    kpis: {
      totalProducts: store.products.filter((p) => p.status !== 'archived').length,
      totalCategories: store.categories.filter((c) => c.isActive).length,
      ...(metrics ? {
        totalOrders:metrics.totalOrders,totalRevenue:metrics.collectedRevenue,
        pendingOrders:canSeeOrders?metrics.pendingOrders:null,pendingPayments:metrics.pendingPayments,
        pendingCustomRequests:canSeeCustom?metrics.pendingCustomRequests:null,
        upcomingBookings:canSeeBookings?metrics.upcomingBookings:null,
        activeOffers:null,pendingReviews:null,
      } : catalogueOnly ? {
        totalOrders:null, totalRevenue:null, pendingOrders:null, pendingPayments:null,
        pendingCustomRequests:null, upcomingBookings:canSeeBookings ? (pool?await cloudBookings():appointments()).filter(b=>['Pending','Confirmed'].includes(b.status) && b.eventDate>=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})).length : null, activeOffers:null, pendingReviews:null,
      } : {
        totalOrders: canSeeOrders || role === 'marketing_admin' ? store.orders.length : null,
        totalRevenue: canSeeRevenue ? totalRevenue : null,
        pendingOrders: canSeeOrders ? pendingOrdersCount : null,
        pendingPayments: canSeeRevenue ? pendingPaymentCount : null,
        pendingCustomRequests: canSeeCustom ? pendingCustomCount : null,
        upcomingBookings: canSeeBookings ? upcomingBookingsCount : null,
        activeOffers: activeOffersCount,
        pendingReviews: store.reviews.filter((r) => !r.approved).length,
      }),
      lowStockCount: lowStockProducts.length,
    },
    lowStockProducts: lowStockProducts.map((p) => ({
      id: p.id,
      name: p.name,
      stockQty: p.stockQty,
      category: p.category,
    })),
    categoryBreakdown,
    recentOrders: canSeeOrders ? orders.slice(0, 5) : [],
    recentActivity: catalogueOnly ? [] : store.auditLogs.slice(0, 8),
  });
}));

// =========================================================================
// 2. PRODUCTS, VARIANTS, PRICING, INVENTORY, MEDIA & SEO
router.use(['/products', '/offers'], (req, res, next) => {
  if (['POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.once('finish', () => {
      if (res.statusCode < 300) pricingEvents.emit('change');
    });
  }
  next();
});
// =========================================================================
router.use('/products', productsRouter);

// =========================================================================
// 3. CATEGORIES
// =========================================================================
router.get('/categories', requireRole(...PERMISSIONS.VIEW_PRODUCTS), referenceData('categories'), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, categories: store.categories });
});

router.post('/categories', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), validate(categoryCreateSchema), referenceData('categories'), (req, res) => {
  const store = getDemoStore();
  const { name, tagline = '', description = '', subcategories = [] } = req.body;
  if (!slugify(name) || ['offers','services','custom-order'].includes(slugify(name)) ||
      store.categories.some(c => c.slug === slugify(name) || slugify(c.name) === slugify(name))) {
    return res.status(409).json({ success:false, message: 'Choose a unique, non-reserved category name.' });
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
  return res.status(201).json({ success: true, category: cat });
});

router.patch('/categories/:id', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), checkId(categoryId), validate(categoryUpdateSchema), referenceData('categories'), (req, res) => {
  const store = getDemoStore();
  const cat = store.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ success: false, message: 'Category not found.' });
  if (req.body.subcategories && store.products.some(p =>
    (p.categoryId === cat.id || p.categorySlug === cat.slug || p.category === cat.name) &&
    p.subcategory && cat.subcategories?.includes(p.subcategory) && !req.body.subcategories.includes(p.subcategory)))
    return res.status(409).json({ success:false, message:'Reassign products before removing their subcategory labels.' });
  if (req.body.name !== undefined && req.body.name !== cat.name) {
    const key = slugify(req.body.name);
    if (!key || ['offers','services','custom-order'].includes(key) ||
        store.categories.some(c => c !== cat && (c.slug === key || slugify(c.name) === key)))
      return res.status(409).json({ success:false, message:'Choose a unique, non-reserved category name.' });
    for (const product of store.products) {
      if (product.categoryId === cat.id || product.categorySlug === cat.slug || product.category === cat.name)
        product.category = req.body.name;
    }
    cat.name = req.body.name;
  }
  if (req.body.tagline !== undefined) cat.tagline = String(req.body.tagline);
  if (req.body.description !== undefined) cat.description = String(req.body.description);
  if (Array.isArray(req.body.subcategories)) cat.subcategories = req.body.subcategories;
  if (req.body.isActive !== undefined) cat.isActive = Boolean(req.body.isActive);
  appendAuditLog(req.admin, 'CATEGORY_UPDATED', 'category', cat.id, 'Updated ' + cat.name);
  return res.json({ success: true, category: cat });
});

router.get('/categories/:id', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), checkId(categoryId), categoryAction);
router.post('/categories/:id/reassign', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), checkId(categoryId), validate(reassignSchema), categoryAction);
router.delete('/categories/:id', requireRole(...PERMISSIONS.MANAGE_CATEGORIES), checkId(categoryId), categoryAction);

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

function campaignError(offer, products) {
  const { productIds, startDate, endDate, discountValue, discountType } = offer;
  if (startDate && endDate && startDate > endDate) return 'End date must not precede start date.';
  if (!productIds?.length) return null;
  if (!startDate || !endDate) return 'Select both dates for product discounts.';
  if (discountValue <= 0 || (discountType === 'percent' && discountValue > 100)) {
    return 'Enter a positive discount of at most 100%.';
  }
  for (const id of productIds) {
    const product = products.find(p => p.id === id);
    if (!product || product.categorySlug === 'services' || product.type === 'service') return 'Select a valid product.';
    if (product.price <= 0 || (discountType === 'fixed' && discountValue > product.price)) {
      return 'Discount cannot exceed the original price.';
    }
  }
  return null;
}

router.post('/offers', requireRole(...PERMISSIONS.MANAGE_OFFERS), validate(offerCreateSchema), adminCatalogue, (req, res) => {
  const store = getDemoStore();
  const error = campaignError(req.body, req.catalogue.products);
  if (error) return res.status(400).json({ success: false, message: error });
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
    productIds: req.body.productIds,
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

router.patch('/offers/:id', requireRole(...PERMISSIONS.MANAGE_OFFERS), validate(offerUpdateSchema), adminCatalogue, (req, res) => {
  const store = getDemoStore();
  const offer = store.offers.find((o) => o.id === req.params.id);
  if (!offer) return res.status(404).json({ success: false, message: 'Offer not found.' });
  const error = campaignError({ ...offer, ...req.body }, req.catalogue.products);
  if (error && !(req.body.isActive === false && Object.keys(req.body).length === 1)) {
    return res.status(400).json({ success: false, message: error });
  }
  Object.assign(offer, {
    productIds: req.body.productIds ?? offer.productIds,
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
router.get('/orders', requireRole(...PERMISSIONS.VIEW_ORDERS), handler(async(req, res) => {
  res.set('Cache-Control','private, no-store');
  if(pool){
    const restricted=isPurchasesDisabled()||isSubmissionsDisabled();
    const orders=await adminOrders(pool,req.admin.role,null,restricted);
    let rates=null;
    if(!restricted&&env.whatsappNumber&&PERMISSIONS.UPDATE_ORDER_FULFILMENT.includes(req.admin.role)){
      const {rows}=await pool.query('SELECT approved FROM bazaar.delivery_draft WHERE singleton AND active AND approved=draft');
      try{rates=approvedPolicy(rows[0]?.approved).rates}catch{ /* Keep recording closed. */ }
    }
    return res.json({success:true,orders,rates,whatsappEnabled:Boolean(rates),
      cancellationEnabled:!restricted&&process.env.ALLOW_COD_CANCELLATION==='true'});
  }
  const store = getDemoStore();
  res.json({ success: true, orders: store.orders });
}));

router.post('/orders/whatsapp',blockPurchases,blockSubmissions,requireRole(...PERMISSIONS.UPDATE_ORDER_FULFILMENT),
  handler(async(req,res)=>{
    if(!env.whatsappNumber)return res.status(503).json({message:'WhatsApp ordering is unavailable.'});
    if(pool){
      const result=await recordWhatsAppOrder(pool,req.admin,req.body);
      return res.status(result.reused?200:201).set('Cache-Control','private, no-store').json(result);
    }
    const store=getDemoStore();
    const {requestId,delivery,lines}=req.body||{};
    if(!delivery?.name||!/^[6-9]\d{9}$/.test(String(delivery?.phone||'').replace(/\D/g,'').slice(-10))||!Array.isArray(lines)||!lines.length){
      return res.status(400).json({success:false,message:'Check customer details and selected products.'});
    }
    if(requestId){
      const existing=store.orders.find(o=>o.requestId===requestId);
      if(existing)return res.status(200).json({success:true,order:existing,reused:true});
    }
    const items=[];
    let subtotal=0;
    const decrements=[];
    for(const line of lines){
      const qty=Number(line.qty);
      const product=store.products.find(p=>p.id===line.productId&&p.status==='active'&&p.type==='ready');
      if(!product||!Number.isInteger(qty)||qty<1||qty>50||Number(product.stockQty)<qty){
        return res.status(409).json({success:false,message:'Product unavailable or insufficient stock.'});
      }
      decrements.push([product,qty]);
      const unitPrice=Number(product.price);
      subtotal+=unitPrice*qty;
      items.push({productId:product.id,name:product.name,qty,unitPrice,selectedSize:line.selectedSize||'',selectedColour:line.selectedColour||''});
    }
    for(const [product,qty] of decrements)product.stockQty=Number(product.stockQty)-qty;
    const fee=Number.isFinite(store.settings.deliveryFee)?Number(store.settings.deliveryFee):0;
    const now=new Date();
    const prefix=`MB-WA-${String(now.getFullYear()).slice(-2)}${String(now.getMonth()+1).padStart(2,'0')}-`;
    const seq=store.orders.filter(o=>o.orderNumber?.startsWith(prefix)).length+1;
    const order={
      id:`ord-${Date.now()}-${seq}`,
      requestId:requestId||null,
      orderNumber:`${prefix}${String(seq).padStart(4,'0')}`,
      channel:'whatsapp',
      customerName:String(delivery.name).trim(),
      phone:String(delivery.phone).replace(/\D/g,'').slice(-10),
      address:[delivery.house,delivery.street,delivery.area,delivery.city,delivery.state,delivery.pin].filter(Boolean).join(', '),
      notes:String(delivery.instructions||'').trim(),
      pickupOnCampus:false,
      paymentMethod:'COD',
      paymentStatus:'COD pending',
      orderStatus:'New',
      items,
      subtotal,
      discountAmount:0,
      shippingFee:fee,
      total:subtotal+fee,
      createdAt:now.toISOString(),
    };
    store.orders.unshift(order);
    appendAuditLog(req.admin,'WHATSAPP_ORDER_RECORDED','order',order.orderNumber,`Recorded confirmed WhatsApp COD order ${order.orderNumber}.`);
    saveDemoStore();
    return res.status(201).json({success:true,order,reused:false});
  }));

router.patch('/orders/:id/collection',blockPurchases,blockSubmissions,requireRole(...PERMISSIONS.UPDATE_ORDER_PAYMENT),
  handler(async(req,res)=>{
    if(req.body?.cashReceived!==true||Object.keys(req.body).length!==1)
      return res.status(400).json({message:'Confirm cash was received.'});
    if(!pool){
      const store=getDemoStore();
      const order=store.orders.find(o=>o.id===req.params.id);
      if(!order)return res.status(404).json({success:false,message:'Order not found.'});
      if(order.orderStatus!=='Delivered')return res.status(409).json({success:false,message:'Mark order Delivered before recording COD cash collection.'});
      order.paymentStatus='COD collected';
      order.collectedAt=new Date().toISOString();
      appendAuditLog(req.admin,'COD_CASH_COLLECTED','order',order.orderNumber,`COD cash collected for ${order.orderNumber}.`);
      saveDemoStore();
      return res.json({success:true,order});
    }
    const order=await changeCod(pool,req.admin,req.params.id,'collect');
    res.set('Cache-Control','private, no-store').json({order});
  }));

router.patch(
  '/orders/:id/fulfilment',
  blockPurchases,
  requireRole(...PERMISSIONS.UPDATE_ORDER_FULFILMENT),
  validate(fulfilmentUpdateSchema),
  (req,res,next)=>pool?blockSubmissions(req,res,next):next(),
  (req,res,next)=>{
    if(!pool)return next();
    return changeCod(pool,req.admin,req.params.id,req.body.orderStatus,{allowCancellation:process.env.ALLOW_COD_CANCELLATION==='true'})
      .then(order=>res.set('Cache-Control','private, no-store').json({order}),next);
  },
  (req, res) => {
    const store = getDemoStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const validStatuses = [
      'New',
      'Confirmed',
      'Packed',
      'Shipped',
      'Delivered',
      'Cancelled',
    ];
    if (!validStatuses.includes(req.body.orderStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid fulfilment status.' });
    }
    if (order.orderStatus!==req.body.orderStatus && (['Cancelled','Delivered'].includes(order.orderStatus) ||
        validStatuses.indexOf(req.body.orderStatus)<validStatuses.indexOf(order.orderStatus)))
      return res.status(409).json({message:'That order status change is unavailable.'});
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
  blockPurchases,
  requireRole(...PERMISSIONS.UPDATE_ORDER_PAYMENT),
  validate(paymentUpdateSchema),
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
  handler(async(req,res)=>{
    const store=pool?{orders:await adminOrders(pool,req.admin.role,null,isPurchasesDisabled()||isSubmissionsDisabled())}:getDemoStore();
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
        o.pickupOnCampus ? 'Legacy' : 'Delivery',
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

    if(!pool)appendAuditLog(
      req.admin,
      'CSV_EXPORTED',
      'report',
      'orders',
      `Exported ${store.orders.length} orders to CSV.`
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mrcas-bazaar-orders.csv"');
    res.set('Cache-Control','private, no-store').send([header, ...rows].join('\n'));
  })
);

// =========================================================================
// 6. CUSTOM REQUESTS
// =========================================================================
async function requestStore(id) {
  if(pool){
    const result=await pool.query('SELECT data FROM bazaar.design_requests '+(id?'WHERE id=$1':"ORDER BY data->>'createdAt' DESC"),id?[id]:[]);
    return {customRequests:result.rows.map(row=>row.data)};
  }
  const requests=market().prepare('SELECT data FROM design_requests ORDER BY rowid DESC').all().map(r=>JSON.parse(r.data));
  return {customRequests:[...requests,...(env.allowDemo?getDemoStore().customRequests:[])]};
}
async function stylingStore(){
  if(pool)return {...await schedule(),serviceBookings:await cloudBookings()};
  return env.dataMode==='demo_store' ? getDemoStore() :
    {services:services(),serviceBookings:appointments(),blockedDates:blockedDates()};
}

router.get('/custom-requests', requireRole(...PERMISSIONS.VIEW_CUSTOM_ADVANCES), handler(async (req,res) => {
  const store = await requestStore(req.params.id);
  res.json({ success: true, customRequests: store.customRequests });
}));

router.patch(
  '/custom-requests/:id',
  blockSubmissions,
  requireRole('super_admin', 'cdft_admin', 'accounts_admin'),
  validate(customRequestUpdateSchema),
  handler(async (req,res) => {
    const store = await requestStore(req.params.id);
    const item = store.customRequests.find((r) => r.id === req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Custom request not found.' });

    const original=JSON.stringify(item);
    const transitions={'New':['Quoted','Cancelled'],'Quoted':['Advance Paid','In Making','Cancelled'],
      'Advance Paid':['In Making','Cancelled'],'In Making':['Ready','Cancelled'],'Ready':['Delivered','Cancelled']};
    if (req.body.status && req.body.status!==item.status && !transitions[item.status]?.includes(req.body.status))
      return res.status(409).json({message:'Invalid request status change.'});
    if (req.admin.role==='accounts_admin' && (req.body.quotedPrice!==undefined ||
        (req.body.status && req.body.status!=='Advance Paid')))
      return res.status(403).json({message:'Accounts can only record advances.'});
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

    if(pool){
      const saved=await pool.query('UPDATE bazaar.design_requests SET data=$1 WHERE id=$2 AND data=$3',[item,item.id,original]);
      if(!saved.rowCount)return res.status(409).json({message:'Request changed. Reload and retry.'});
      return res.json({success:true,customRequest:item});
    }
    if (market().prepare('SELECT 1 FROM design_requests WHERE id=?').get(item.id)) {
      market().prepare('UPDATE design_requests SET data=? WHERE id=?').run(JSON.stringify(item),item.id);
      return res.json({success:true,customRequest:item});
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
  })
);

// =========================================================================
// 7. SERVICE BOOKINGS, SERVICE PRICING & BLOCKED DATES
// =========================================================================
router.get('/bookings', requireRole(...PERMISSIONS.MANAGE_BOOKINGS), handler(async (req,res) => {
  const store = await stylingStore();
  res.json({
    success: true,
    bookings: !pool && env.allowDemo ? [...appointments(),...store.serviceBookings] : store.serviceBookings,
    services: store.services,
    blockedDates: store.blockedDates,
  });
}));

router.patch('/bookings/:id', blockSubmissions, requireRole(...PERMISSIONS.MANAGE_BOOKINGS), validate(bookingUpdateSchema), handler(async (req,res) => {
  const store = await stylingStore();
  if(pool){
    const booking=await appointment(req.params.id,null,req.body,false,pool,req.admin.id);
    return res.json({success:true,booking});
  }
  const sql=market().prepare('SELECT data FROM appointments WHERE id=?').get(req.params.id);
  const booking = sql ? JSON.parse(sql.data) : store.serviceBookings.find(b=>b.id===req.params.id);
  if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
  const status=req.body.status??booking.status;
  const date=req.body.eventDate??booking.eventDate;
  const time=req.body.timeSlot??booking.timeSlot;
  const changingTime=req.body.eventDate!==undefined||req.body.timeSlot!==undefined;
  if(!allowedBookingChange(booking.status,status) ||
    (changingTime && !['Pending','Confirmed'].includes(status)))
    return res.status(409).json({message:'Invalid appointment change.'});
  if(changingTime || status==='Confirmed'){
    const stamp=Date.parse(date+'T'+time+':00+05:30');
    if(!Number.isFinite(stamp)||stamp<=Date.now()||store.blockedDates.some(d=>d.date===date)||
      store.serviceBookings.some(b=>b.id!==booking.id && b.status!=='Cancelled' &&
        b.serviceName===booking.serviceName && b.eventDate===date && b.timeSlot===time))
      return res.status(409).json({message:'Choose another future appointment.'});
  }
  if (req.body.status !== undefined) booking.status = String(req.body.status);
  if (req.body.eventDate !== undefined) booking.eventDate = String(req.body.eventDate);
  if (req.body.timeSlot !== undefined) booking.timeSlot = String(req.body.timeSlot);
  if (sql) {
    if (!saveAppointment(market(),booking)) return res.status(409).json({message:'Conflicting booking.'});
    return res.json({success:true,booking});
  }
  appendAuditLog(
    req.admin,
    'BOOKING_UPDATED',
    'service_booking',
    booking.bookingNumber,
    `Updated booking ${booking.bookingNumber} status to "${booking.status}".`
  );
  saveDemoStore();
  return res.json({ success: true, booking });
}));

async function saveService(req, res, next) {
  const created = [];
  try {
    const store = await stylingStore();
    const previous = store.services.find(s => s.id === req.params.id);
    if (req.params.id && !previous) return res.status(404).json({ success:false, message:'Service not found.' });
    const { name, description, startingPrice = null, isActive = false } = { ...previous, ...req.body };
    const fields = ['image', 'banner'];
    const uploads = fields.filter(field => req.body[field] === 'upload');
    const photos = await gallery(uploads.map(field => ({ alt:name + ' ' + field })), [], req.files || [], created);
    if ((!env.isSupabaseConfigured && store !== await stylingStore()) || (previous && !store.services.includes(previous)) ||
        store.services.some(s => s !== previous && s.name.toLowerCase() === name.toLowerCase())) {
      await cleanup(created);
      return res.status(409).json({ success:false, message:'Service already exists or changed. Reload before saving.' });
    }
    const service = {
      ...(previous || { id:randomUUID(), slug:slugify(name) || randomUUID() }),
      name, description, startingPrice, isActive,
      ...(req.body.availability!==undefined ? {availability:req.body.availability} : {}),
      ...(req.body.durationMinutes!==undefined ? {durationMinutes:req.body.durationMinutes} : {}),
      ...(req.body.demo !== undefined ? {demo:req.body.demo} : {}),
      pricePlaceholder:previous && req.body.startingPrice === undefined ? previous.pricePlaceholder :
        startingPrice === null ? 'Price pending confirmation' : 'Starting from ₹' + startingPrice,
    };
    for (const field of fields) {
      if (req.body[field] === 'upload') service[field] = photos[uploads.indexOf(field)].url;
      if (req.body[field] === 'remove') service[field] = '';
    }
    if(pool){
      const saved=previous
        ? await pool.query('UPDATE bazaar.styling SET data=$1 WHERE id=$2 AND data=$3',[service,previous.id,previous])
        : await pool.query('INSERT INTO bazaar.styling VALUES($1,$2) ON CONFLICT DO NOTHING',[service.id,service]);
      if(!saved.rowCount){
        await cleanup(created);
        return res.status(409).json({message:'Service changed. Reload and retry.'});
      }
      return res.status(previous?200:201).json({success:true,service});
    }
    if (env.isSupabaseConfigured) {
      const db=market();
      const saved=previous
        ? db.prepare('UPDATE OR IGNORE styling SET data=? WHERE id=? AND data=?').run(JSON.stringify(service),previous.id,JSON.stringify(previous))
        : db.prepare('INSERT OR IGNORE INTO styling VALUES (?,?)').run(service.id,JSON.stringify(service));
      if (!saved.changes) {
        await cleanup(created);
        return res.status(409).json({message:'Service already exists or changed. Reload and retry.'});
      }
      return res.status(previous?200:201).json({success:true,service});
    }
    // Older bookings only hold the display name. Keep their historical text
    // and bind them to the original service before a rename.
    if (previous && name !== previous.name) {
      for (const booking of store.serviceBookings) {
        if (!booking.serviceId && booking.serviceName === previous.name) booking.serviceId = previous.id;
      }
    }
    if (previous) store.services[store.services.indexOf(previous)] = service;
    else store.services.push(service);
    appendAuditLog(req.admin, previous ? 'SERVICE_UPDATED' : 'SERVICE_CREATED', 'service', service.id, name);
    return res.status(previous ? 200 : 201).json({ success:true, service });
  } catch (error) {
    await cleanup(created);
    next(error);
  }
}

const manageService = requireRole(...PERMISSIONS.MANAGE_BOOKINGS);
router.get('/services', manageService, handler(async (req,res) => {
  res.json({ success:true, services:(await stylingStore()).services });
}));
router.get('/services/:id', manageService, checkId(serviceId), handler(async (req,res) => {
  const service = (await stylingStore()).services.find(s => s.id === req.params.id);
  if (!service) return res.status(404).json({ success:false, message:'Service not found.' });
  res.json({ success:true, service });
}));
router.post('/services', manageService, upload, validate(serviceSchema), saveService);
router.patch('/services/:id', manageService, checkId(serviceId), upload, validate(serviceUpdateSchema), saveService);
router.delete('/services/:id', manageService, checkId(serviceId), handler(async (req,res) => {
  const store = await stylingStore();
  const service = store.services.find(s => s.id === req.params.id);
  if (!service) return res.status(404).json({ success:false, message:'Service not found.' });
  if (store.serviceBookings.some(b => b.serviceId ? b.serviceId === service.id : b.serviceName === service.name))
    return res.status(409).json({ success:false, message:'This service has bookings. Unpublish it instead.' });
  if (env.isSupabaseConfigured) {
    if(pool)await pool.query('DELETE FROM bazaar.styling WHERE id=$1',[service.id]);
    else market().prepare('DELETE FROM styling WHERE id=?').run(service.id);
    return res.json({success:true});
  }
  store.services = store.services.filter(s => s !== service);
  appendAuditLog(req.admin, 'SERVICE_DELETED', 'service', service.id, service.name);
  res.json({ success:true });
}));

router.patch('/services/:id/price', requireRole(...PERMISSIONS.MANAGE_SERVICE_PRICING), checkId(serviceId), validate(servicePriceUpdateSchema), handler(async (req,res) => {
  const store = await stylingStore();
  const srv = store.services.find((s) => s.id === req.params.id);
  if (!srv) return res.status(404).json({ success: false, message: 'Service not found.' });
  const price = req.body.startingPrice === null || req.body.startingPrice === '' ? null : Number(req.body.startingPrice);
  srv.startingPrice = price;
  srv.pricePlaceholder =
    price !== null && Number.isFinite(price)
      ? `Starting from ₹${price}`
      : req.body.pricePlaceholder || 'Starting price: ₹ [TBD — Price Pending Confirmation]';
  if(pool)await pool.query('UPDATE bazaar.styling SET data=data || $1::jsonb WHERE id=$2',
    [{startingPrice:price,pricePlaceholder:srv.pricePlaceholder},srv.id]);
  else if (env.isSupabaseConfigured) market().prepare('UPDATE styling SET data=? WHERE id=?').run(JSON.stringify(srv),srv.id);
  else saveDemoStore();
  return res.json({ success: true, service: srv });
}));

router.post('/blocked-dates', requireRole(...PERMISSIONS.MANAGE_BLOCKED_DATES), validate(blockedDateCreateSchema), handler(async (req,res) => {
  const store = await stylingStore();
  const { date, reason } = req.body;
  if (!date || !reason?.trim()) {
    return res.status(400).json({ success: false, message: 'Date and reason are required.' });
  }
  if (store.blockedDates.some((d) => d.date === date)) {
    return res.status(400).json({ success: false, message: 'Date is already blocked.' });
  }
  const entry = { id: `blk-${Date.now()}`, date, reason: reason.trim() };
  if(pool){
    await transaction(async c=>{
      await c.query('SELECT id FROM bazaar.styling ORDER BY id FOR UPDATE');
      const existing=await c.query(`SELECT id FROM bazaar.appointments
        WHERE data->>'status' IN ('Pending','Confirmed')
          AND (data->>'eventDate'=$1 OR (
            data->>'eventDate'=to_char($1::date-1,'YYYY-MM-DD')
            AND (data->>'eventDate')::date + (data->>'timeSlot')::time
              + make_interval(mins=>coalesce((data->>'durationMinutes')::int,1)) > $1::date
          )) LIMIT 1`,[date]);
      if(existing.rowCount)throw Object.assign(Error('Date has active bookings.'),{status:409});
      await c.query('INSERT INTO bazaar.unavailable_dates VALUES($1,$2,$3)',[entry.id,date,entry.reason]);
    });
  }else if (env.isSupabaseConfigured) {
    market().prepare('INSERT INTO unavailable_dates VALUES (?,?,?)').run(entry.id,entry.date,entry.reason);
  } else {
    store.blockedDates.push(entry);
    saveDemoStore();
  }
  return res.status(201).json({ success: true, blockedDate: entry });
}));

router.delete('/blocked-dates/:id', requireRole(...PERMISSIONS.MANAGE_BLOCKED_DATES), handler(async (req,res) => {
  const store = await stylingStore();
  const idx = store.blockedDates.findIndex((d) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Blocked date not found.' });
  if(pool)await pool.query('DELETE FROM bazaar.unavailable_dates WHERE id=$1',[req.params.id]);
  else if (env.isSupabaseConfigured) market().prepare('DELETE FROM unavailable_dates WHERE id=?').run(req.params.id);
  else {
    store.blockedDates.splice(idx, 1);
    saveDemoStore();
  }
  return res.json({ success: true });
}));

// =========================================================================
// 8. MAKERS, BANNERS, COUPONS, REVIEWS, CUSTOMERS, REPORTS
// =========================================================================
router.get('/makers', requireRole(...PERMISSIONS.VIEW_PRODUCTS), referenceData('makers'), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, makers: store.makers });
});

router.post('/makers', requireRole('super_admin', 'cdft_admin'), validate(makerCreateSchema), referenceData('makers'), (req, res) => {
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

router.patch('/makers/:id', requireRole(...PERMISSIONS.MANAGE_MAKERS), validate(makerUpdateSchema), referenceData('makers'), (req, res) => {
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

router.post('/banners', requireRole(...PERMISSIONS.MANAGE_BANNERS), validate(bannerCreateSchema), (req, res) => {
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

router.patch('/banners/:id', requireRole(...PERMISSIONS.MANAGE_BANNERS), validate(bannerUpdateSchema), (req, res) => {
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

router.post('/coupons', requireRole(...PERMISSIONS.MANAGE_COUPONS), validate(couponCreateSchema), (req, res) => {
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

router.patch('/coupons/:id', requireRole(...PERMISSIONS.MANAGE_COUPONS), validate(couponUpdateSchema), (req, res) => {
  const store = getDemoStore();
  const cpn = store.coupons.find((c) => c.id === req.params.id);
  if (!cpn) return res.status(404).json({ success: false, message: 'Coupon not found.' });
  if (req.body.isActive !== undefined) cpn.isActive = Boolean(req.body.isActive);
  saveDemoStore();
  return res.json({ success: true, coupon: cpn });
});

adminReviews(router,requireRole(...PERMISSIONS.MODERATE_REVIEWS),handler);

router.get(
  '/customers',
  requireRole('super_admin', 'cdft_admin', 'accounts_admin', 'marketing_admin'),
  handler(async(req,res,next)=>{
    if(pool){
      const page=req.query.page??'1';
      if(typeof page!=='string'||!/^[1-9]\d{0,5}$/.test(page))return res.status(400).json({message:'Invalid customer page.'});
      return res.set('Cache-Control','private, no-store').json({success:true,...await customerStats(pool,req.admin.role,Number(page))});
    }
    if(env.dataMode!=='demo_store')return res.status(503).json({message:'Registered customers require the private PostgreSQL connection.'});
    next();
  }),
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

router.get('/reports', requireRole(...PERMISSIONS.VIEW_REPORTS), adminCatalogue,handler(async(req,res,next)=>{
  if(!pool)return next();
  const canSeeFinancials=PERMISSIONS.VIEW_REVENUE.includes(req.admin.role);
  const totals=await summary(pool,req.admin.role);
  const byCategory=await categorySales(pool,req.catalogue,canSeeFinancials);
  return res.json({success:true,canSeeFinancials,summary:totals,byCategory,source:'cod'});
}), (req, res) => {
  if (env.dataMode !== 'demo_store') {
    return res.status(503).json({success:false, message:'Order reports are unavailable in catalogue mode.'});
  }
  const store = req.catalogue;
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

router.post('/users', requireRole(...PERMISSIONS.MANAGE_USERS), validate(userCreateSchema), (req, res) => {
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

router.patch('/users/:id', requireRole(...PERMISSIONS.MANAGE_USERS), validate(userUpdateSchema), (req, res) => {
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

// A draft cannot authorize delivery or change the fee charged at checkout.
const settingsAdmin=requireRole(...PERMISSIONS.MANAGE_SETTINGS);
router.get('/settings/delivery',settingsAdmin,handler(async(req,res)=>{
  const info=pool ? (await pool.query('SELECT draft,active,approved=draft AS approved FROM bazaar.delivery_draft WHERE singleton')).rows[0]
    : {draft:getDemoStore().settings.deliveryDraft};
  res.set('Cache-Control','no-store').json({draft:info?.draft??null,orderingEnabled:false,
    ...(pool?{active:info?.active===true,approved:info?.approved===true}:{})});
}));
router.put('/settings/delivery',settingsAdmin,validate(deliveryDraftSchema),handler(async(req,res)=>{
  if(pool){
    const saved=await pool.query('UPDATE bazaar.delivery_draft SET draft=$1, active=false, changed_at=now() WHERE singleton',[req.body]);
    if(saved.rowCount!==1)return res.status(503).json({message:'Delivery settings unavailable.'});
  }else{
    getDemoStore().settings.deliveryDraft=req.body;
    appendAuditLog(req.admin,'DELIVERY_DRAFT_UPDATED','settings','global','Updated delivery draft.');
    saveDemoStore();
  }
  res.json({draft:req.body,orderingEnabled:false});
}));

router.patch('/settings/delivery/availability',settingsAdmin,handler(async(req,res)=>{
  if(typeof req.body?.active!=='boolean'||Object.keys(req.body).length!==1)
    return res.status(400).json({message:'Choose the delivery availability.'});
  if(!pool)return res.status(503).json({message:'Requires an approved database policy.'});
  const active=req.body.active;
  await transaction(async client=>{
    const row=(await client.query('SELECT approved,approved=draft AS matches FROM bazaar.delivery_draft WHERE singleton FOR UPDATE')).rows[0];
    if(!row||(active&&!row.matches))throw Object.assign(new Error('Delivery approval required.'),{status:409});
    if(active)approvedPolicy(row.approved);
    await client.query('UPDATE bazaar.delivery_draft SET active=$1,changed_at=now() WHERE singleton',[active]);
  });
  res.json({active,orderingEnabled:false});
}));

router.get('/settings', requireRole(...PERMISSIONS.MANAGE_SETTINGS), (req, res) => {
  const store = getDemoStore();
  res.json({ success: true, settings: store.settings });
});

router.patch('/settings', requireRole(...PERMISSIONS.MANAGE_SETTINGS), validate(settingsUpdateSchema), (req, res) => {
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

router.get('/audit-logs', requireRole(...PERMISSIONS.VIEW_AUDIT_LOGS), handler(async(req,res)=>{
  if(supabaseAdmin){
    const {data,error}=await supabaseAdmin.from('audit_logs')
      .select('id,created_at,action,entity_type,admin_id').order('created_at',{ascending:false}).limit(100);
    if(error)return res.status(503).json({message:'Audit log unavailable.'});
    return res.json({success:true,auditLogs:data.map(row=>({
      id:row.id,createdAt:row.created_at,action:row.action,summary:row.entity_type,
      adminEmail:row.admin_id?'Admin '+row.admin_id.slice(0,8):'System or removed account'
    }))});
  }
  const store = getDemoStore();
  res.json({ success: true, auditLogs: store.auditLogs });
}));

router.post('/demo-reset', requireRole('super_admin'), (req, res) => {
  if (!env.allowDemo || env.isSupabaseConfigured) {
    return res.status(400).json({
      success: false,
      message: 'Demo reset is disabled in this environment.',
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
