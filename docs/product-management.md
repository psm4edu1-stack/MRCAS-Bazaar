# Product management and launch handoff

## Local review

Open [Admin → Products](http://localhost:5174/products), sign in with an authorised account and choose **Draft**. The nine entries were entered via the local Admin interface, not a database seed. They persist in the ignored server data directory and do not travel with a checkout. Do not reset demo data to deploy products. The [Shop](http://localhost:5173/shop) still shows only published records.

The source is [MRCAS Bazaar Product Description](reference-assets/MRCAS_Bazaar_Product_Description.docx). [Review files](reference-assets/catalogue-review/) contain byte-for-byte JPEGs and [extracted text](reference-assets/catalogue-review/entries.json) in document order. Running `python docs/prepare_catalogue.py` from the repository root regenerates the review files, not products. No SQL or API calls are made by this tool.

| Entry | Product / review note | JPEG numbers | Proposed category |
|---|---|---|---|
| 1.1 | Set of three crystal beaded bracelets | 1, 2 | Accessories |
| 1.2 | Gold-tone pearl jewellery set, printed background | 3 | Accessories |
| 1.3 | Same title and copy as 1.2, different photograph; confirm identity before publishing | 4 | Accessories |
| 1.4 | Navy denim embroidered necklace and accessories | 5, 6 | Accessories |
| 1.5 | Four embroidered coasters | 7, 8 | Home Décor |
| 1.6 | Wire-wrapped blue stone jewellery | 9, 10 | Accessories |
| 1.7 | Two decorative cushion covers; title taken from Package Includes because no title was given | 11 | Home Décor |
| 1.8 | Multi-layer pearl waist chain | 12, 13 | Accessories |
| 1.9 | Denim beaded jewellery with yellow embellishments | 14 | Accessories |

No commercial details are inferred. Confirm pricing, fulfilment type, quantity for ready stock and any maker credit. Confirm that the earlier local listing named Bracelet does not refer to 1.1. Review 1.2/1.3 together; archive one if they are the same item. Check orientation, lighting and legibility of jewellery photos, particularly 3, 4, 9, 10 and 14. Do not substitute another product.

## Configure a Supabase environment

1. Use a staging project first. Review and apply outstanding [migrations](../supabase/migrations/) in number order through 006. Do not reapply earlier migrations. If categories are absent, review the existing [category setup](../supabase/seed/001_categories.sql). No product seed is required.
2. Set server-only SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, NODE_ENV=production, ALLOW_DEMO_MODE=false and CORS_ORIGIN for both frontends. Set VITE_API_URL for each frontend to the public API base ending in /api/v1. Never put a service key in a frontend variable. Restart and verify a real active admin_users account tied to Supabase Auth. Do not use a demo account.
3. Verify the existing product-media bucket from migration 003. Migration 006 restricts product writes to the API; the bucket is public for delivery, **not confidential storage**. Anyone with a valid image URL can view the image, even if a listing is unpublished. Use only photos approved for this purpose.
4. PRODUCT_IMAGE_MB is the server-side input limit per file (8 by default, range 1–20). Configure ingress for five such files plus form data. The bucket limit applies separately to each optimised object. The API decodes still JPEG/PNG/WebP, limits pixels, applies orientation and creates 1920 and 480 pixel maximum-width WebPs with unique immutable keys. Keep the originals in the source archive. Removing/replacing a managed photo cleans up its variants after the database write. Check server logs for failed cleanup; verify keys are unreferenced before retrying. Soft deletion keeps the gallery attached.
5. Validate real Auth roles, storage permissions, upload/overwrite prevention, published-only reads, order handling and recovery in staging before launch. The existing non-catalogue order, campaign and audit stores are still local, not a complete production order system. Stock reservation is transactional within PostgreSQL, not across the separate order store. Admin pagination and Shop filtering currently operate on a full catalogue response.

## Entering the nine items on a new deployment

Local drafts do not migrate when Supabase is enabled. Repeat the following **through the Admin Portal** for each row above:

1. Check that the local demonstration notice is absent. Search by name, then compare the source slug and photos with any matches. Edit an existing match rather than creating it again.
2. As Super Admin or CDFT choose **Add Product**. Copy the name, editable source-numbered slug, full description and available details from the review file. Select the confirmed category. Leave unknown fields blank.
3. Select the corresponding image files from the table (e.g. image1.jpeg and image2.jpeg). Write descriptive alt text for each. Use Earlier, Later or Make primary to set order. **Save as draft**. A draft requires a name and category; incomplete drafts can have no photos.
4. Review the saved record, supply verified price and product type and specify quantity for ready stock. A customisable product is made to order. Use published maker credits only with consent. Choose **Publish product** when at least one photograph is approved. Verify Shop, search, detail and cart. Archive to withdraw a listing. Super Admin can confirm soft deletion; deleted slugs stay reserved.
5. Super Admin and VisCom manage existing photography. Marketing and Super Admin manage SEO. Duplicate copies descriptive fields to an unsaved draft, not the SKU, photos, offers or inventory count.

## API and implementation inventory

Under /api/v1: authenticated GET and POST /admin/products; PATCH and DELETE /admin/products/:id; PATCH suffixes /media, /stock, /pricing and /seo. POST and core/media PATCH accept multipart with a JSON product field and ordered photos files for new entries in the images array. Retained images use their existing URL. Omit images for metadata-only updates. Existing /admin/categories, /admin/makers, overview, reports and offer validation use the configured catalogue. Public GET /storefront, /products and /products/:slug and POST /orders use that catalogue. Published maps to the existing active status.

**Created:** [photo editor](../admin/src/pages/ProductPhotos.jsx), [product routes](../server/src/routes/products.js), [catalogue adapter](../server/src/store/catalogue.js), [image storage](../server/src/store/productPhotos.js), [migration 006](../supabase/migrations/006_product_catalogue.sql), [extractor](prepare_catalogue.py), [review files](reference-assets/catalogue-review/) and this guide.

**Modified:**
- Admin: [ProductsPage](../admin/src/pages/ProductsPage.jsx).
- Storefront: [StoreContext](../client/src/context/StoreContext.jsx), [ShopPage](../client/src/pages/customer/ShopPage.jsx), [ShopDiscovery](../client/src/components/shop/ShopDiscovery.jsx), [ProductDetailPage](../client/src/pages/customer/ProductDetailPage.jsx), [ProductCard](../client/src/components/shop/ProductCard.jsx), [SmartImage](../client/src/components/common/SmartImage.jsx).
- API: [app](../server/src/app.js), [environment validation](../server/src/config/env.js), [admin routes](../server/src/routes/admin.routes.js), [admin schemas](../server/src/routes/admin.schemas.js), [public routes](../server/src/routes/public.routes.js), [demo store](../server/src/store/demoStore.js), [integration tests](../server/tests/integration.test.js), [dependencies](../server/package.json) and [lockfile](../server/package-lock.json).
- Local runtime only: ignored demo-store.json plus 28 WebP files in server/data/product-media.
