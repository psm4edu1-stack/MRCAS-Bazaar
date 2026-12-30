import { supabaseAdmin as db } from '../config/supabase.js';
import { services, blockedDates } from './market.js';
import { env } from '../config/env.js';
import { appendAuditLog, getDemoStore, saveDemoStore } from './demoStore.js';

export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

const columns = {
  categoryId:'category_id', subcategoryId:'subcategory_id', makerId:'maker_id',
  type:'product_type', stockQty:'stock_qty', lowStockThreshold:'low_stock_threshold',
  leadTimeDays:'lead_time_days', shortDescription:'short_description', longDescription:'long_description',
  compareAtPrice:'compare_at_price', careInstructions:'care_instructions', deliveryInfo:'delivery_info',
  bestseller:'is_bestseller', featured:'is_featured', customisable:'is_customisable',
  videoUrl:'video_url', photographerName:'photographer_name', seoTitle:'seo_title',
  metaDescription:'meta_description', deletedAt:'deleted_at', createdAt:'created_at', updatedAt:'updated_at',
};
for (const key of 'id name slug price sku material dimensions weight colours sizes status subcategory'.split(' ')) columns[key] = key;

async function rows(table, select, published, includeDeleted = false) {
  if(env.vpsPeer && ['products','categories','makers'].includes(table)){
    const items=(await pool.query('SELECT payload FROM bazaar.source_'+table+" ORDER BY payload->>'id'")).rows.map(r=>r.payload);
    if(table!=='products')return items;
    const media=(await pool.query('SELECT payload FROM bazaar.source_product_media')).rows.map(r=>r.payload);
    return items.filter(p=>includeDeleted||(!p.deleted_at&&(!published||p.status==='active')))
      .map(p=>({...p,product_media:media.filter(m=>m.product_id===p.id)}));
  }
  const result = [];
  for (;;) {
    let query = db.from(table).select(select).order('id').range(result.length, result.length + 499);
    if (table === 'products' && !includeDeleted) {
      query = query.is('deleted_at', null);
      if (published) query = query.eq('status', 'active');
    }
    if (query.abortSignal) query=query.abortSignal(AbortSignal.timeout(18000));
    const { data, error } = await query;
    if (error) fail('Catalogue unavailable. Check Supabase migrations and connectivity.', 503);
    result.push(...data);
    if (data.length < 500) return result;
  }
}

export async function catalogue(published = false) {
  if (!db) {
    if (!env.allowDemo) fail('Configure Supabase to access products.', 503);
    const store = getDemoStore();
    return { categories:store.categories, makers:store.makers, products:store.products.filter(p => !p.deletedAt) };
  }
  const [records, cats, people] = await Promise.all([
    rows('products', '*,product_media(*)', published),
    rows('categories', '*'), rows('makers', '*'),
  ]);
  const visible = published ? cats.filter(c => c.is_active) : cats;
  const categories = visible.map(c => mapCategory(c,visible));
  const makers = people.map(mapMaker);
  const products = records.map(row => {
    const p = Object.fromEntries(Object.entries(columns).map(([key,col]) => [key,row[col]]));
    const cat = categories.find(c => c.id === p.categoryId);
    
    const maker = makers.find(m => m.id === p.makerId);
    p.category = cat?.name;
    p.categorySlug = cat?.slug;
    p.makerName = maker?.name || '';
    p.makerDept = maker?.department || '';
    p.images = row.product_media.filter(m => m.media_type === 'image')
      .sort((a,b) => a.display_order - b.display_order)
      .map((m,i) => ({ url:m.media_url, alt:m.alt_text, thumbnail:m.thumbnail_url, path:m.storage_path, order:i, primary:i === 0 }));
    p.image = p.images[0]?.url;
    if (row.offer_price != null) p.offer = { enabled:row.offer_enabled, price:row.offer_price,
      startDate:row.offer_start_date, endDate:row.offer_end_date };
    return p;
  });
  // The commercial stock ledger is authoritative once enabled. Never sell unsynced lines.
  if(pool&&!isPurchasesDisabled()){
    const {rows}=await pool.query('SELECT product,stock,active,price_paise FROM bazaar.inventory');
    const inventory=new Map(rows.map(row=>[row.product,row]));
    for(const p of products){
      const entry=inventory.get(String(p.id));
      const price=Number(entry?.price_paise);
      p.stockQty=entry?.active&&p.type==='ready'&&Number.isSafeInteger(price)&&price>0 ? entry.stock:0;
      if(published&&p.stockQty>0){
        // Never combine a stale published offer with a different checkout price.
        const expected=price/100;
        if(Number(p.price)!==expected||p.offer?.enabled){
          p.price=expected;
          delete p.offer;
        }
      }
    }
  }
  // The server client bypasses RLS. Match the publication rules even for direct slug reads.
  if (published) {
    const active = new Set(categories.map(c => c.id));
    return { categories, makers:makers.filter(m => m.consentGiven && m.status === 'active')
      .map(({id,name,department,year,bio,specialty,photoUrl,status,consentGiven})=>
        ({id,name,department,year,bio,specialty,photoUrl,status,consentGiven})),
      products:products.filter(p => active.has(p.categoryId)) };
  }
  return { products, categories, makers };
}

export async function adminCatalogue(req,res,next) {
  try {
    const data = await catalogue();
    req.catalogue = db ? data : { ...getDemoStore(), ...data };
    next();
  } catch (err) { next(err); }
}

import {isPurchasesDisabled} from '../middleware/previewGuard.js';
import {pool,schedule} from './postgres.js';
export async function withCatalogue(req, res, next) {
  try {
    const data = await catalogue(true);
    const consent = new Set(data.makers.filter(m => m.consentGiven && m.status === 'active').map(m => m.id));
    // No campaign, booking or payment configuration is sourced from the demo store in Supabase mode.
    const calendar=pool ? await schedule() : null;
    const extras = db ? {
      services:calendar?.services ?? services(), offers:[], banners:[], reviews:[], blockedDates:(calendar?.blockedDates ?? blockedDates()).map(({date})=>({date})), settings:{},
    } : getDemoStore();
    req.catalogue = { ...extras, ...data, products:data.products.map(p => {
      const item = { ...p };
      if (!data.makers.some(m => m.name === item.photographerName && consent.has(m.id))) delete item.photographerName;
      if (!consent.has(item.makerId)) {
        delete item.makerName;
        delete item.makerDept;
        delete item.makerId;
      }
      return item;
    }) };
    next();
  } catch (err) { next(err); }
}

export async function persist(p, previous, changeImages) {
  if (!db) {
    const { products } = getDemoStore();
    if (products.some(other => other.id !== p.id && other.slug === p.slug)) fail('Slug already reserved.',409);
    if (products.some(other => other.id !== p.id && other.sku?.trim().toLowerCase() === p.sku.toLowerCase()))
      fail('SKU already reserved.',409);
    if (previous) {
      if (!products.includes(previous)) fail('Product changed. Reload before saving.',409);
      products[products.indexOf(previous)] = p;
    } else products.unshift(p);
    saveDemoStore();
    return;
  }
  const record = Object.fromEntries(Object.entries(columns).map(([key,col]) => [col,p[key] ?? null]));
  const { data, error } = await db.rpc('save_catalogue_product', {
    item:{ ...record, offer_enabled:p.offer?.enabled ?? false, offer_price:p.offer?.price ?? null,
      offer_start_date:p.offer?.startDate ?? null, offer_end_date:p.offer?.endDate ?? null },
    expected:previous?.updatedAt ?? null, photos:changeImages ? p.images : null,
  });
  if (!error) p.updatedAt = data;
  if (error?.code === '23505') fail(error.message.includes('sku') ? 'SKU already reserved.' : 'Slug already reserved.',409);
  if (error?.code === 'P0001') fail('Product changed. Reload before saving.',409);
  if (error) fail('Supabase could not save the product. Check fields and migration 006.',503);
}


function mapCategory(c,cats) {
  return { ...c, isActive:c.is_active, parentId:c.parent_id, image:c.image_url,
    sortOrder:c.sort_order, subcategories:c.subcategory_labels ?? cats.filter(x=>x.parent_id===c.id).map(x=>x.name) };
}

function mapMaker(m) {
  return { ...m, consentGiven:m.consent_given, photoUrl:m.photo_url, year:m.year_of_study };
}

// Use the same category and maker records as the product editor when Supabase is configured.
export function referenceData(table) {
  return async (req,res,next) => {
    if (!db) return next();
    try {
      const category = table === 'categories';
      const convert = category ? mapCategory : mapMaker;
      if (req.method === 'GET') {
        const all = await rows(table,'*');
        return res.json({ success:true, [table]:all.filter(x=>!x.parent_id).map(x=>convert(x,all)) });
      }
      const b = req.body;
      const fields = category ? {
        name:b.name, tagline:b.tagline, description:b.description, is_active:b.isActive,
        subcategory_labels:b.subcategories,
      } : req.admin.role === 'viscom_admin' ? {photo_url:b.photoUrl} : {
        name:b.name, department:b.department, year_of_study:b.year, bio:b.bio, specialty:b.specialty,
        consent_given:b.consentGiven, status:b.status, photo_url:b.photoUrl,
      };
      if (category && !req.params.id) {
        fields.slug = b.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
          .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
        if (!fields.slug || ['offers','custom-order','services'].includes(fields.slug)) fail('Choose a different category name.');
      }
      const query = db.from(table);
      const write = req.params.id ? query.update(fields).eq('id',req.params.id) : query.insert(fields);
      const {data,error} = await write.select().single();
      if (error) fail('Could not save '+table+'. Check for duplicate names or invalid fields.');
      res.status(req.params.id ? 200 : 201).json({ success:true,[category?'category':'maker']:convert(data,[]) });
    } catch (error) { next(error); }
  };
}

// The confirmation preview and the write use the same dependency rules.
// Recheck on DELETE: another admin may have assigned a product since preview.
export async function categoryAction(req, res, next) {
  try {
    const store = db ? null : getDemoStore();
    const records = db ? await rows('categories', '*') : null;
    const categories = db ? records.map(c => mapCategory(c, records)) : store.categories;
    const cat = categories.find(c => c.id === req.params.id);
    if (!cat) fail('Category not found.', 404);
    const children = categories.filter(c => c.parentId === cat.id);
    const subcategories = new Set([...(cat.subcategories || []), ...children.map(c => c.name)]);
    const products = db
      ? (await rows('products', 'id,category_id,subcategory_id', false, true))
        .filter(p => p.category_id === cat.id || p.subcategory_id === cat.id)
      : store.products.filter(p => p.categoryId === cat.id || p.subcategoryId === cat.id ||
        p.categorySlug === cat.slug || p.category === cat.name);
    const link = '/shop/' + cat.slug;
    const promotions = db
      ? (await rows('banners','id,cta_link')).filter(b => b.cta_link === link)
      : [...store.offers, ...store.banners].filter(b => b.to === link);
    const reasons = [];
    if (cat.slug === 'services') reasons.push('Services is a protected category.');
    if (products.length) reasons.push(`${products.length} linked product(s), including archived records.`);
    if (subcategories.size) reasons.push(`${subcategories.size} subcategory label(s) or child categories.`);
    if (promotions.length) reasons.push(`${promotions.length} linked promotion(s).`);
    if (req.method === 'GET') {
      return res.json({ success:true, category:cat, dependencies:{
        productCount:products.length, subcategoryCount:subcategories.size,
        canDelete:!reasons.length, reasons,
      } });
    }
    if (req.method === 'POST') {
      const target = categories.find(c => c.id === req.body.targetId);
      if (!target) fail('Destination category not found.', 404);
      if (cat === target || !target.isActive || target.parentId || target.slug === 'services' || cat.slug === 'services')
        fail('Choose a different active product category.');
      if (!products.length) fail('No products to reassign.', 409);
      const updatedAt = new Date().toISOString();
      if (db) {
        const { error, data } = await db.from('products').update({
          category_id:target.id, subcategory_id:null, subcategory:null, updated_at:updatedAt,
        }).eq('category_id',cat.id).select('id');
        if (error) fail('Could not reassign products.', 409);
        return res.json({ success:true, reassigned:data.length });
      }
      for (const p of products) Object.assign(p, {
        category:target.name, categoryId:target.id, categorySlug:target.slug,
        subcategory:'', subcategoryId:null, updatedAt,
      });
      appendAuditLog(req.admin, 'CATEGORY_REASSIGNED', 'category', cat.id,
        `Moved ${products.length} products to ${target.name}.`);
      return res.json({ success:true, reassigned:products.length });
    }
    if (reasons.length) fail('Category in use. ' + reasons.join(' '), 409);
    if (db) {
      const { error, data } = await db.from('categories').delete().eq('id',cat.id).select('id');
      if (error) fail('Cannot delete category. Check linked products and permissions.',409);
      if (!data.length) fail('Category not found.',404);
    } else {
      store.categories = categories.filter(c => c !== cat);
      appendAuditLog(req.admin, 'CATEGORY_DELETED', 'category', cat.id, 'Deleted ' + cat.name);
    }
    return res.json({ success:true });
  } catch (error) { next(error); }
}
