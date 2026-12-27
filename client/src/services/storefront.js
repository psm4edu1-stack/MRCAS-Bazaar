// The preview endpoint publishes active rows only and omits private catalogue fields.
const sampleImages = new Map([
  ['Satin Bow, Scrunchie & Hair Clip Pack', 'accessories-clips'],
  ['Braided Jute Table Runner & Wall Set', 'jute-runner'],
  ['Pastel Chenille Flower Bouquet', 'chenille-flowers'],
  ['Crochet Utility Pouch & Keychain', 'crochet-pouch'],
  ['Kundan & Silk Thread Bangles Set', 'kundan-bangles'],
  ['Royal Navy & Gold Mandala Canvas', 'mandala-art'],
  ['Custom Embroidered Kerchief & Keychain Set', 'embroidery-gift'],
  ['Hand-Painted Floral Cotton-Silk Saree', 'handpainted-saree'],
]);

function slugify(name) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function normalizeStorefront(data) {
  if (!Array.isArray(data?.products)) throw new Error('Invalid storefront response');
  if (data.readOnly !== true) return data;

  const categories = new Map();
  const slugs = new Set();
  const products = data.products.filter(row => !row.status || row.status === 'active').map(row => {
    const category = row.category.replace(/^\[Demo\]\s*/i, '');
    const categorySlug = slugify(category);
    categories.set(categorySlug, { id:categorySlug, slug:categorySlug, name:category, isActive:true });
    const base = slugify(row.name) || 'product';
    let slug = base;
    for (let n = 2; slugs.has(slug); n++) slug = base + '-' + n;
    slugs.add(slug);
    const sample = row.name.startsWith('[Demo] ') && sampleImages.get(row.name.slice(7));
    const image = row.image || (sample ? '/images/' + sample + '.svg' : undefined);
    return {
      ...row, readOnly:true, id:row.id || 'preview-' + slug, slug, status:'active',
      category, categorySlug, categoryId:categorySlug, shortDescription:row.description, longDescription:row.description,
      image, images:row.images?.length ? row.images : image ? [{url:image, alt:row.alt || row.name}] : [],
    };
  });
  return {
    dataMode:'supabase', readOnly:true, products, categories:[...categories.values()],
    makers:[], services:[], offers:[], banners:[], reviews:[], blockedDates:[], settings:{},
  };
}
