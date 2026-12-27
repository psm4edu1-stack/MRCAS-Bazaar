# Publish original products to the staging shop

Use the same staging project that serves the catalogue on port 5050. The local demonstration portal on 5174 uses a different database.

## One-time access

1. Confirm the project reference in server/.env.staging.local against the staging dashboard. Keep this file unchanged. In the dashboard API Keys area, copy a backend secret key from that project. Create the Git-ignored file `server/.env.staging-admin.local` with just one line. Fill the value after the equals sign with the key beginning with `sb_secret_`. Never paste it in chat or Vite settings.

   ```dotenv
   SUPABASE_SERVICE_ROLE_KEY=
   ```

2. Sign in with an existing active staging administrator who has the cdft_admin or super_admin role. If none exists, the project owner can create a confirmed user in Supabase Authentication and insert a matching row in public.admin_users using Table Editor. Use the exact Auth user UUID for id, that person's full_name and email, department CDFT, role cdft_admin and is_active true for a catalogue editor. Use an authorized account only. Do not overwrite existing users, enable demo login or change RLS.

3. From the repository root, run these commands in separate terminals.

   ```powershell
   npm.cmd --prefix server run staging:admin
   npm.cmd --prefix admin run staging
   ```

   The authenticated API listens on 127.0.0.1:5051. The staging portal is at http://localhost:5175/products. For customer accounts and bookings follow [marketplace.md](marketplace.md). For catalogue-only access use the separate read-only API on 5050 and React on 5173. If those are stopped, use `npm.cmd --prefix server run staging` and `npm.cmd --prefix client run dev -- --mode readonly` in separate terminals. Restart the 5050 process once after this update for multi-photo galleries. Use the staging-only client setup in [staging.md](staging.md). Do not configure a production server or client URL for this preview.

## Review and publish

1. In Products, choose an entry under **Products from MRCAS BAZAR PD**. Click **Review product**. These nine local templates and 14 original photos are in server/data/document-review, outside Git. They remain local until you save. Keep a private backup of that folder and the original Word file.
2. Check the name, active category, description, image order and alt text. For 1.3 verify the three rings and selling unit because the source repeats 1.2's text. For 1.7 verify the title inferred from the cushion description. The suggested category may be a staging category labelled [Demo]. Create a separate active category in the portal first if needed.
3. Supply the real price. Choose Ready to Ship and enter stock, or Made to Order. Only use photographs cleared for public access. Even draft saves upload images to the public product-media bucket. A draft hides the listing, not the image URL.
4. **Publish Product** adds the item to the staging shop. **Save as Draft** keeps the listing off the shop. Edit an existing row to publish a draft or change a listing. Selecting the document template again creates a new product.
5. Check http://localhost:5173/shop with filters cleared. Refocus or refresh the tab, or wait for the next 10-second refresh. The preview shows the short description, price and photos. It does not enable payments or checkout. Unpublish returns a listing to draft.

If a save fails, inspect the products list before retrying. Check project matching, active role, product-media storage and server permissions for the existing catalogue RPC. Do not loosen anonymous or authenticated grants.
