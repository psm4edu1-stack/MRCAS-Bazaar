-- Read-only. Run as an authorized reviewer on the confirmed shop database.
-- An owner sees more than the hosted runtime. Compare against its authenticated
-- /admin/services response and the public storefront before inferring absence.
BEGIN READ ONLY;
WITH originals(name,asset,description) AS (VALUES
  ('Mehendi','/bazaar/mehendi.webp','Traditional and artistic henna designs for celebrations, cultural events and special occasions.'),
  ('Nail Art','/bazaar/nail-art.webp','Creative nail designs, decorative patterns and elegant nail styling.'),
  ('Hair-do','/bazaar/hair-do.webp','Traditional and modern hairstyles for college events, celebrations and special occasions.'),
  ('Saree Pre-pleating','/bazaar/saree.webp','Professional saree preparation and pleating for a neat, elegant traditional appearance.')
)
SELECT o.name AS original, o.asset AS candidate_media, o.description AS candidate_description,
       s.id, s.data->>'name' AS current_name, s.data->>'description' AS current_description,
       s.data->>'isActive' AS active, s.data->>'demo' AS demo,
       s.data->>'startingPrice' AS starting_price, s.data->>'priceApproved' AS price_approved,
       s.data->>'durationMinutes' AS minutes, s.data->>'durationApproved' AS duration_approved,
       s.data->'availability' AS hours, COALESCE(s.data->>'image','')<>'' AS has_image
FROM originals o FULL JOIN bazaar.styling s
  ON lower(btrim(s.data->>'name'))=lower(o.name) ORDER BY original, current_name;

SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity, p.policyname, p.cmd, p.roles
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
LEFT JOIN pg_policies p ON p.schemaname=n.nspname AND p.tablename=c.relname
WHERE n.nspname='bazaar' AND c.relname IN ('styling','appointments','unavailable_dates','booking_events');
SELECT table_name, grantee, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema='bazaar' AND table_name IN ('styling','appointments','unavailable_dates','booking_events')
AND grantee IN ('bazaar_runtime','bazaar_booking','anon','authenticated','service_role')
ORDER BY table_name, grantee, column_name;
COMMIT;
