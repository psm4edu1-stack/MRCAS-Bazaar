// Prints SQL only. No database connection or filesystem writes.
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('./migrations/', import.meta.url);
const files = readdirSync(dir).filter(f => /^00[1-7]_.*\.sql$/.test(f)).sort();
if (files.length !== 7) throw Error('Expected migrations 001–007');
const sql = files.map(file => readFileSync(new URL(file, dir), 'utf8')
  .replace(/^\s*(begin|commit);\s*$/gim, '\n')).join('\n');
const tables = [...sql.matchAll(/CREATE TABLE IF NOT EXISTS (public\.\w+)/gi)].map(m => m[1]);
if (tables.length !== 17) throw Error('Review schema before staging');
console.log(`BEGIN;
DO $guard$
BEGIN
 IF EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p','v','m','f','S'))
 OR EXISTS (SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN
 ('current_admin_role','is_active_admin','set_updated_at','generate_order_number','decrement_product_stock','reserve_catalogue_stock','save_catalogue_product'))
 OR EXISTS (SELECT FROM storage.buckets)
 OR EXISTS (SELECT FROM auth.users)
 OR EXISTS (SELECT FROM pg_policies WHERE schemaname='storage' AND tablename='objects')
 THEN RAISE EXCEPTION 'Expected empty staging project. Stop and review existing objects.'; END IF;
END $guard$;
${sql}
-- Dedicated preview only. Limit Data API reads to the columns used by the preview.
REVOKE ALL ON ${tables.join(', ')} FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_order_number() FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT(id,name,is_active) ON public.categories TO anon;
GRANT SELECT(id,name,short_description,price,category_id,status,deleted_at,offer_enabled,offer_price,offer_start_date,offer_end_date) ON public.products TO anon;
GRANT SELECT(product_id,media_type,media_url,alt_text,display_order) ON public.product_media TO anon;
CREATE POLICY preview_products ON public.products AS RESTRICTIVE FOR SELECT TO anon
 USING (status='active' AND deleted_at IS NULL AND EXISTS
 (SELECT FROM public.categories c WHERE c.id=category_id AND c.is_active));
CREATE POLICY preview_images ON public.product_media AS RESTRICTIVE FOR SELECT TO anon
 USING (media_type='image' AND EXISTS (SELECT FROM public.products p WHERE p.id=product_id));
CREATE POLICY preview_no_storage_writes ON storage.objects AS RESTRICTIVE FOR ALL TO anon, authenticated
 USING (false) WITH CHECK (false);
COMMIT;`);