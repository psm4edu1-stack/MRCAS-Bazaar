import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { sellingProduct } from './utils/productOffers.js';

const imageRoot = fileURLToPath(new URL('../../client/public/images/', import.meta.url));
const placeholders = new Set([
  'kundan-bangles', 'chenille-flowers', 'jute-runner', 'mandala-art',
  'crochet-pouch', 'handpainted-saree', 'accessories-clips', 'embroidery-gift',
].map(name => '/images/' + name + '.svg'));

// No imports from the full API, admin auth, checkout or JSON store.
export function previewApp(db, origin) {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: { directives: {
    imgSrc: ["'self'", origin], upgradeInsecureRequests: null,
  } } }));
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET') return res.sendStatus(405);
    next();
  });
  for (const path of placeholders) {
    app.get(path, (req, res) => res.sendFile(path.slice('/images/'.length), { root: imageRoot }));
  }
  app.get('/', (req, res) => res.sendFile('index.html', { root: import.meta.dirname + '/preview' }));
  app.get('/preview.js', (req, res) => res.sendFile('catalogue.js', { root: import.meta.dirname + '/preview' }));
  app.get('/api/v1/storefront', async (req, res) => {
    try {
      const products = [];
      for (;;) {
        const { data, error } = await db.from('products').select(`
          id,name,short_description,price,offer_enabled,offer_price,offer_start_date,offer_end_date,
          category:categories!products_category_id_fkey!inner(name),
          product_media(media_url,alt_text,display_order,media_type)
        `).eq('status','active').is('deleted_at',null).eq('category.is_active',true)
          .order('id').range(products.length, products.length + 99);
        if (error) throw error;
        if (!data.length) break;
        for (const row of data) {
          const photos = row.product_media.filter(m => m.media_type === 'image' &&
            (placeholders.has(m.media_url) || m.media_url.startsWith(origin + '/storage/v1/object/public/product-media/')))
            .sort((a,b) => a.display_order - b.display_order)
            .map(m => ({ url:m.media_url, alt:m.alt_text }));
          const photo = photos[0];
          products.push(sellingProduct({
            name: row.name, description: row.short_description, category: row.category.name,
            id:row.id, price: row.price, image: photo?.url, alt: photo?.alt,
            images:photos.length ? photos : undefined,
            offer: { enabled: row.offer_enabled, price: row.offer_price,
              startDate: row.offer_start_date, endDate: row.offer_end_date },
          }));
        }
      }
      res.json({ readOnly: true, products });
    } catch {
      res.status(503).json({ message: 'Catalogue unavailable. Check staging URL, key, Data API and schema.' });
    }
  });
  return app;
}
