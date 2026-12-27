# College catalogue rehearsal and one-time import

[Open the exact SQL](../supabase/college-demo.sql). Use only an already initialized, dedicated staging project with the [read-only preview schema](staging.md). The SQL Editor must be able to see all catalogue rows and switch to anon. No service key, Storage upload, new grants or migration replay is required.

1. In Supabase Dashboard confirm the project is dedicated to staging. Match its project reference with the hostname in server/.env.staging.local. Stop if unsure. Run [check-preview.sql](../supabase/check-preview.sql) and confirm the preview policies, RLS, grants and restricted routines described in the staging guide. Review the import in full. It inserts only three categories, eight active products and eight image references. Product names and category names start with [Demo]. Stock and prices are fictional.
2. In a new SQL Editor query paste the complete college-demo.sql. Select and run **only the first SELECT**, ending at `as staging_pin;`. Copy its result into the quoted constant in the editor in place of `PASTE_STAGING_PIN`. Keep the quotes. The pin combines database process start time and the products table identifier to catch accidental changes of target. It cannot establish which project is staging. Confirm that yourself before copying it. After a database restart recheck the project and repeat this step.
3. Deselect any selection. Run the entire batch with the final `rollback;` unchanged. Check the eight rows returned under the anonymous role, including the category names, prices and image paths. If the editor hides the result, run the batch through the final SELECT with the reset and rollback still included using a client that displays all results, or check the successful eight-row assertions and review the values in the SQL. No rows persist after this rehearsal.
4. After explicit approval, reconfirm the same project and change **only the last** `rollback;` to `commit;` in the SQL Editor. Run the entire batch once. Never run selected INSERT statements. If a guard fails, stop and inspect the error. Do not clear data or weaken permissions. A repeat run refuses any existing categories, products or media including unpublished rows.
5. From the repository root start or restart `npm.cmd --prefix server run staging`. Visit http://127.0.0.1:5050 and verify eight illustrated cards. The local preview serves the exact SVGs from client/public/images. The SQL stores relative URLs, so other hosts must serve the same files. No product images are uploaded to Supabase.

| Category | Expected samples |
|---|---|
| Home Décor (4) | Chenille bouquet ₹299, jute runner ₹499, mandala canvas ₹650, crochet pouch ₹380 |
| Accessories (2) | Kundan bangles ₹349, hair accessories ₹199 |
| Others (2) | Painted saree ₹1,850, embroidered gift set ₹249 |

The rows are public through the staging Data API after commit. This workflow never imports maker profiles or transaction data. The preview remains read-only. Do not start the full checkout API for the demonstration.
