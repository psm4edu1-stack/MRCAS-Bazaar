import { z } from 'zod';
import { productOfferSchema } from '../utils/productOffers.js';
import { ALL_ADMIN_ROLES } from '../config/roles.js';

/**
 * Zod schemas for admin mutation endpoints in `admin.routes.js`.
 * Centralised so validation rules can be reviewed independently of handlers.
 * All admin endpoints are already gated by authenticateAdmin + requireRole;
 * these schemas close the remaining input-trust gap on state-changing routes.
 */

export const FULFILMENT_STATUSES = [
  'New',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];
export const DEMO_PAYMENT_STATUSES = ['Pending Verification (Demo)', 'Paid (Demo)', 'Refunded'];
export const CUSTOM_REQUEST_STATUSES = [
  'New',
  'Quoted',
  'Advance Paid',
  'In Making',
  'Ready',
  'Delivered',
  'Cancelled',
];
export const BOOKING_STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];

const optionalText = (max) => z.string().trim().max(max).optional();
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid YYYY-MM-DD date required');

// ---- Products ----
const photos = z.array(z.object({
  url: optionalText(2048), alt:z.string().trim().min(3,'Describe the photograph.').max(240),
})).max(5).optional();
const money = z.number().nonnegative().max(99999999.99).multipleOf(0.01);
const count = z.number().int().nonnegative().max(2147483647).nullish();
export const productUpdateSchema = z.object({
  offer: productOfferSchema,
  name: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(2).optional(),
  subcategory: optionalText(120),
  price: money.nullish(), compareAtPrice: money.nullish(), lowStockThreshold:count,
  sku:optionalText(100), material:optionalText(500), dimensions:optionalText(200),
  weight:optionalText(100), deliveryInfo:optionalText(1200), slug:optionalText(160),
  featured:z.boolean().optional(), makerId:optionalText(100).nullable(), version:optionalText(64),
  images:photos,
  type: z.enum(['ready', 'custom']).nullish(),
  stockQty: count,
  leadTimeDays: count,
  sizes: z.array(z.string().trim().max(80)).optional(),
  colours: z.array(z.string().trim().max(80)).optional(),
  shortDescription: optionalText(600),
  longDescription: optionalText(5000),
  careInstructions: optionalText(1000),
  customisable: z.boolean().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
});

export const productMediaUpdateSchema = z.object({
  images:photos, version:optionalText(64),
  videoUrl:z.union([z.literal(''),z.string().url().regex(/^https?:/).max(500)]).optional(),
  photographerName:optionalText(120),
});

export const productSeoUpdateSchema = z.object({
  seoTitle: optionalText(160),
  metaDescription: optionalText(320),
  slug: optionalText(160),
  bestseller: z.boolean().optional(),
});

export const pricingUpdateSchema = z.object({
  price: money,
});

export const stockUpdateSchema = z.object({
  stockQty: z.number().int().min(0).max(2147483647),
});

// ---- Categories ----
export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: optionalText(200).default(''),
  description: optionalText(1000).default(''),
  subcategories: z.array(z.string().trim().min(1).max(80)).optional().default([]),
});

export const categoryUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  tagline: optionalText(200),
  description: optionalText(1000),
  subcategories: z.array(z.string().trim().min(1).max(80)).optional(),
  isActive: z.boolean().optional(),
}).strict().refine(data => Object.keys(data).length > 0);

export const categoryId = z.union([z.string().regex(/^cat-\d+$/), z.string().uuid()]);
export const serviceId = z.union([z.string().regex(/^srv-\d+$/), z.string().uuid()]);
export const reassignSchema = z.object({ targetId:categoryId }).strict();

// ---- Offers ----
export const offerCreateSchema = z.object({
  productIds: z.array(z.string().min(1)).optional().default([]),
  badge: optionalText(60).default('Special Offer'),
  title: z.string().trim().min(2).max(160),
  subtitle: optionalText(240).default(''),
  discountType: z.enum(['percent', 'fixed']).optional().default('percent'),
  discountValue: z.coerce.number().finite().min(0).optional().default(10),
  startDate: z.union([z.string().date(), z.literal('')]).default(''),
  endDate: z.union([z.string().date(), z.literal('')]).default(''),
  to: optionalText(160).default('/shop'),
  image: optionalText(300).default('/images/kundan-bangles.svg'),
  isActive: z.boolean().optional().default(true),
});

export const offerUpdateSchema = offerCreateSchema.partial();

// ---- Orders ----
export const fulfilmentUpdateSchema = z.object({
  orderStatus: z.enum(FULFILMENT_STATUSES),
});

export const paymentUpdateSchema = z.object({
  paymentStatus: z.enum(DEMO_PAYMENT_STATUSES),
});

// ---- Custom requests / bookings / services ----
export const customRequestUpdateSchema = z.object({
  status: z.enum(CUSTOM_REQUEST_STATUSES).optional(),
  quotedPrice: z.union([z.literal(''), z.null(), z.coerce.number().finite().min(0)]).optional(),
  advancePaid: z.coerce.number().finite().min(0).optional(),
});

export const bookingUpdateSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  eventDate: z.string().date().optional(),
  timeSlot: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
});

const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const availabilitySchema=z.object({
  days:z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(days=>new Set(days).size===days.length),
  opens:clock,closes:clock,
}).strict().refine(v=>v.opens!==v.closes,'Choose distinct opening and closing times.');
export const serviceSchema = z.object({
  availability:availabilitySchema.nullable().optional(),
  durationMinutes:z.number().int().min(1).max(1440).nullable().optional(),
  demo: z.boolean().optional(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(1).max(1200),
  startingPrice: z.number().finite().nonnegative().nullable().optional(),
  isActive: z.boolean().optional(),
  image: z.enum(['keep','upload','remove']).optional(),
  banner: z.enum(['keep','upload','remove']).optional(),
}).strict();

export const serviceUpdateSchema = serviceSchema.partial().refine(data =>
  Object.entries(data).some(([key,value]) => !['image','banner'].includes(key) || value !== 'keep'));

export const servicePriceUpdateSchema = z.object({
  startingPrice: z.union([z.literal(''), z.null(), z.number().finite().min(0)]),
  pricePlaceholder: optionalText(160),
});

export const blockedDateCreateSchema = z.object({
  date: dateString,
  reason: z.string().trim().min(2).max(200),
});

// ---- Makers / banners / coupons / reviews ----
export const makerCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  department: optionalText(40).default('CDFT'),
  year: optionalText(60).default('III B.Sc. CDFT'),
  bio: optionalText(600).default(''),
  specialty: optionalText(120).default(''),
});

export const makerUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  bio: optionalText(600),
  consentGiven: z.boolean().optional(),
  status: z.enum(['active', 'archived']).optional(),
  photoUrl: optionalText(300),
});

export const bannerCreateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: optionalText(240).default(''),
  imageUrl: optionalText(300).default('/images/hero-craft.svg'),
  altText: optionalText(240).default(''),
  placement: z.enum(['hero', 'announcement', 'promo']).optional().default('promo'),
});

export const bannerUpdateSchema = bannerCreateSchema.partial();

export const couponCreateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  discountType: z.enum(['percent', 'fixed']).optional().default('percent'),
  value: z.coerce.number().finite().positive(),
  minOrderAmount: z.coerce.number().finite().min(0).optional().default(0),
  maxUses: z.coerce.number().int().positive().optional().default(100),
});

export const couponUpdateSchema = z.object({
  isActive: z.boolean(),
});

export const reviewUpdateSchema = z.object({
  approved: z.boolean(),
});

// ---- Users / settings ----
export const userCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(6).max(200),
  department: optionalText(80),
  role: z.string().refine((role) => ALL_ADMIN_ROLES.includes(role), 'Invalid administrator role.'),
});

export const userUpdateSchema = z.object({
  role: z
    .string()
    .refine((role) => ALL_ADMIN_ROLES.includes(role), 'Invalid administrator role.')
    .optional(),
  department: optionalText(80),
  isActive: z.boolean().optional(),
});

export const settingsUpdateSchema = z.object({
  storeName: z.string().trim().min(1).max(120).optional(),
  whatsappNumber: z.string().trim().min(8).max(20).optional(),
  upiId: optionalText(120),
  deliveryFee: z.coerce.number().finite().min(0).optional(),
  campusPickupLabel: optionalText(200),
});

const pins=z.array(z.string().regex(/^[1-9]\d{5}$/)).max(10000)
  .refine(list=>new Set(list).size===list.length,'Remove duplicate PIN codes.');
export const deliveryDraftSchema=z.object({
  tariff:z.literal('india-flat-v1').optional(),
  rates:z.object({tamilNadu:z.number().int().positive().safe(),restOfIndia:z.number().int().positive().safe()}).strict().optional(),
  feePaise:z.number().int().nonnegative().safe().nullable(),
  freeFromPaise:z.number().int().positive().safe().nullable().optional(),
  pinFees:z.array(z.object({
    pin:z.string().regex(/^[1-9]\d{5}$/),feePaise:z.number().int().nonnegative().safe(),
  }).strict()).max(10000).optional(),
  eligible:pins,
  excluded:pins,
  areas:z.string().trim().max(2000),
  exclusions:z.string().trim().max(2000),
}).strict().refine(draft=>{
  const excluded=new Set(draft.excluded);
  const fees=(draft.pinFees||[]).map(rule=>rule.pin);
  const eligible=new Set(draft.eligible);
  return new Set(fees).size===fees.length && fees.every(pin=>eligible.has(pin))
    && draft.eligible.every(pin=>!excluded.has(pin));
},'A PIN cannot be both eligible and excluded.');
