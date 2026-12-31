import { readFile } from 'node:fs/promises';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { requireRole } from '../middleware/authorize.js';
import { blockPurchases, isPurchasesDisabled } from '../middleware/previewGuard.js';
import { PERMISSIONS as roles } from '../config/roles.js';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { appendAuditLog } from '../store/demoStore.js';
import { catalogue, fail, persist } from '../store/catalogue.js';
import { cleanup, gallery, limit, upload } from '../store/productPhotos.js';
import { productUpdateSchema, productMediaUpdateSchema, productSeoUpdateSchema,
  stockUpdateSchema, pricingUpdateSchema } from './admin.schemas.js';

const router = Router();
router.use((req,res,next)=>{
  if(['marketing_admin','viscom_admin'].includes(req.admin.role)){
    const send=res.json.bind(res);
    res.json=data=>send(JSON.parse(JSON.stringify(data,(key,value)=>
      /^(stockQty|lowStockThreshold|stock|inventory|costPrice|pricingHistory)$/i.test(key)?undefined:value)));
  }
  next();
});
const run = fn => (req,res,next) => fn(req,res).catch(next);

router.get('/',requireRole(...roles.VIEW_PRODUCTS),run(async (req,res) => {
  res.json({ success:true, ...await catalogue(), maxBytes:limit, mode:env.dataMode,
    ...(env.stagingAdmin && roles.CREATE_PRODUCT.includes(req.admin.role) ? {documentReview:true} : {}) });
}));

// Private local document data is never bundled into either frontend.
if (env.stagingAdmin) {
  const source = new URL('../../data/document-review/', import.meta.url);
  router.get('/document', requireRole(...roles.CREATE_PRODUCT), run(async (req,res) => {
    const entries = JSON.parse(await readFile(new URL('products.json',source),'utf8'));
    res.set('Cache-Control','no-store').json({ entries });
  }));
  router.get('/document/:photo', requireRole(...roles.CREATE_PRODUCT), run(async (req,res) => {
    if (!/^(?:[1-9]|1[0-4])$/.test(req.params.photo)) return res.sendStatus(404);
    const bytes = await readFile(new URL(req.params.photo + '.jpeg',source));
    res.set('Cache-Control','no-store').type('jpeg').send(bytes);
  }));
}

function preview(text = '') {
  const clean = (text || '').replace(/^product description:\s*/i,'').replace(/\s+/g,' ').trim();
  if (clean.length <= 150) return clean;
  const words = clean.slice(0,150).replace(/\s+\S*$/, '');
  return (words.includes(' ') ? words : clean.split(' ')[0]).slice(0,599) + '\u2026';
}

function identifiers(p, products) {
  const others = products.filter(other => other.id !== p.id);
  if (!p.slug) {
    const base = p.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
      .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'product';
    const reserved = new Set(others.map(x => x.slug));
    p.slug = base;
    for (let n = 2; reserved.has(p.slug); n++) {
      const suffix = '-'+n;
      p.slug = base.slice(0,160-suffix.length).replace(/-$/,'') + suffix;
    }
  }
  const prefix = (p.categorySlug || 'gen').slice(0,3).toUpperCase();
  p.sku ||= 'MRCAS-' + prefix + '-' + randomUUID().slice(0,8).toUpperCase();
  if (others.some(x => x.sku?.trim().toLowerCase() === p.sku.toLowerCase())) fail('SKU already reserved.',409);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) fail('Use lowercase letters, numbers and hyphens for the slug.');
  if (others.some(x => x.slug === p.slug)) fail('Slug already reserved.',409);
}

function validateProduct(p,store,old,fields) {
  if (!p.name) fail('Enter a product name.');
  const cat = store.categories.find(c => c.name === p.category && !c.parentId);
  if ((p.category && !cat) || cat?.slug === 'services' || (p.status === 'active' && !cat?.isActive))
    fail('Choose an active product category.');
  p.categoryId = cat?.id ?? null;
  p.categorySlug = cat?.slug;
  if (!old || fields.subcategory !== undefined || old.categoryId !== p.categoryId)
    p.subcategoryId = store.categories.find(c => c.parentId === cat?.id && c.name === p.subcategory)?.id ?? null;
  identifiers(p,store.products);
  const refreshPreview = fields.longDescription !== undefined && old?.shortDescription === preview(old?.longDescription);
  if (fields.shortDescription === undefined && p.longDescription && (!old?.shortDescription || refreshPreview))
    p.shortDescription = preview(p.longDescription);
  if (!old && p.lowStockThreshold == null) p.lowStockThreshold = 5; // Match the existing inventory default.
  const maker = store.makers.find(m => m.id === p.makerId);
  if (p.makerId && !maker) fail('Choose a registered maker.');
  p.makerName = maker?.name || '';
  p.makerDept = maker?.department || '';
  if (p.status === 'active') {
    // Keep legacy inventory, media and pricing patches working without allowing a new incomplete publication.
    const legacyPatch = old?.status === 'active' && !old.longDescription &&
      fields.longDescription === undefined && fields.status === undefined;
    if (!p.longDescription?.trim() && !legacyPatch)
      fail('Enter a product description before publishing.');
    if (p.price == null) fail('Enter a price before publishing.');
    p.type ??= 'ready';
    if (p.type === 'ready' && p.stockQty == null) fail('Enter stock quantity for Ready to Ship.');
  }
  if (p.compareAtPrice != null && (p.price == null || p.compareAtPrice < p.price)) fail('Compare-at price must be at least the selling price.');
  if (p.offer && (p.price == null || p.offer.price >= p.price)) fail('Offer price must be below the original price.');
}

function save(schema,action) {
  return run(async (req,res) => {
    const store = await catalogue();
    const old = store.products.find(p => p.id === req.params.id);
    if (req.params.id && !old) fail('Product not found.',404);
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      fail(issue.path.join('.') + ': ' + issue.message);
    }
    const { images, version, ...fields } = parsed.data;
    if (
      old &&
      isPurchasesDisabled() &&
      fields.stockQty !== undefined &&
      fields.stockQty !== old.stockQty
    ) {
      fail('Inventory changes are temporarily unavailable during this preview.', 503);
    }
    if (version && version !== old?.updatedAt) fail('Product changed. Reload before saving.',409);
    const now = new Date().toISOString();
    const p = { id:randomUUID(), createdAt:now, status:'draft', sizes:[], colours:[], images:[],
      bestseller:false, featured:false, customisable:false, ...old, ...fields, updatedAt:now };
    if (req.method === 'DELETE') {
      p.deletedAt = now;
      p.status = 'archived';
    }
    if (fields.type !== undefined && fields.type !== old?.type) p.customisable = fields.type === 'custom';
    validateProduct(p,store,old,fields);
    const existing = old?.images?.length ? old.images : old?.image ? [{ url:old.image, alt:old.name }] : [];
    if (p.status === 'active' && !(images ?? existing).length) fail('Add a photograph before publishing.');
    const changeImages = Boolean(images && (!old || roles.MANAGE_MEDIA.includes(req.admin.role)));
    if (old && images && !changeImages) {
      const unchanged = existing.length === images.length && existing.every((x,i) =>
        x.url === images[i].url && x.alt === images[i].alt);
      if (!unchanged || req.files?.length) fail('Only VisCom or Super Admin can replace existing media.',403);
    }
    const created = [];
    try {
      if (changeImages) {
        p.images = await gallery(images,existing,req.files || [],created);
        p.image = p.images[0]?.url || '';
      }
      // A concurrent create or a soft-deleted row may reserve the generated URL.
      try {
        await persist(p,old,changeImages);
      } catch (error) {
        if (old || fields.slug || error.status !== 409 || !error.message.startsWith('Slug')) throw error;
        p.slug = p.slug.slice(0,150).replace(/-$/,'') + '-' + p.id.slice(0,8);
        await persist(p,old,changeImages);
      }
    } catch (err) {
      await cleanup(created);
      throw err;
    }
    if (changeImages) await cleanup(existing.filter(x => !p.images.some(y => x.url === y.url)).map(x => x.path));
    const summary = action + ': ' + p.name;
    if (supabaseAdmin) {
      // The product RPC has committed. Never tell the caller to retry a successful mutation.
      try {
        const { error } = await supabaseAdmin.from('audit_logs').insert({
          admin_id:req.admin.id, action, entity_type:'product', entity_id:p.id, metadata:{ summary },
        });
        if (error) throw error;
      } catch {
        console.error('Product saved but audit insert failed', action, p.id);
        return res.status(old ? 200 : 201).json({
          success:true, product:p, warning:'Product saved but audit logging failed.',
        });
      }
    } else {
      appendAuditLog(req.admin,action,'product',p.id,summary);
    }
    res.status(old ? 200 : 201).json({ success:true, product:p });
  });
}

router.post('/',requireRole(...roles.CREATE_PRODUCT),upload,save(productUpdateSchema,'PRODUCT_CREATED'));
router.patch('/:id',requireRole(...roles.EDIT_PRODUCT_CORE),upload,save(productUpdateSchema,'PRODUCT_UPDATED'));
router.patch('/:id/media',requireRole(...roles.MANAGE_MEDIA),upload,save(productMediaUpdateSchema,'MEDIA_UPDATED'));
router.patch('/:id/seo',requireRole(...roles.MANAGE_SEO_BESTSELLER),save(productSeoUpdateSchema,'SEO_UPDATED'));
router.patch('/:id/stock',blockPurchases,requireRole(...roles.MANAGE_INVENTORY),save(stockUpdateSchema,'STOCK_UPDATED'));
router.patch('/:id/pricing',requireRole(...roles.MANAGE_PRICING),save(pricingUpdateSchema,'PRICE_UPDATED'));
router.delete('/:id',requireRole(...roles.DELETE_PRODUCT),save(productUpdateSchema.pick({}),'PRODUCT_DELETED'));
export default router;
