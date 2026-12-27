# Stage 8 catalogue verification · 27 December 2026

**Staging only.** The public reader returned exactly the nine approved IDs. The admin reader returned 17 total, including eight unchanged archived demo products. No drafts remain. Accessories has seven active listings, Home Decor two and Others zero. The three existing categories were renamed in place. IDs, slugs, assignments and media relationships remain intact. The existing icon and filter components read these names dynamically.

| Kit | Product | Category | INR | Stock | Source JPEGs |
|---|---|---|---:|---:|---|
| 1.1 | Crystal Beaded Bracelets – Set of 3 | Accessories | 150 | 88 | 1 / 2 |
| 1.2 | Gold-Tone Pearl Jewellery Set | Accessories | 249 | 10 | 3 |
| 1.3 | Decorative Rings – Set of 3 | Accessories | 129 | 15 | 4 |
| 1.4 | Denim Embroidered Necklace & Accessories | Accessories | 299 | 10 | 5 / 6 |
| 1.5 | Embroidered Fabric Coasters – Set of 4 | Home Decor | 199 | 15 | 7 / 8 |
| 1.6 | Wire-Wrapped Blue Stone Jewellery Set | Accessories | 299 | 10 | 9 / 10 |
| 1.7 | Swan and Peacock Cushion Covers – Set of 2 | Home Decor | 399 | 5 | 11 |
| 1.8 | Multi-Layer Pearl Waist Chain | Accessories | 349 | 10 | 12 / 13 |
| 1.9 | Denim Jewellery with Yellow Stones | Accessories | 249 | 10 | 14 |

All nine are ready-stock listings. The 88 bracelet units retain the verified quantity. All other quantities are demonstration inventory. Obtain institutional approval for every commercial price and a physical stock check before release. No preparation times were inferred.

## Evidence and limits

- The staging environment and storage origin matched the prior verified catalogue. Before updates, five tables matched the preceding snapshot. One original was active and eight were drafts. The initial update paused when computed stock status changed. After checking the partial state, only remaining drafts were updated. All nine now report in_stock. No rows were inserted or deleted.
- Compared descriptions, specifications and all other non-commercial fields to the backup, allowing only approved names, category labels, price, quantity, ready type, publication status, computed stock status and update times. Missing dimensions, materials and care details remain unset where unsupported. For 1.3 the source text repeats the pearl set. Confirm ring design, set size, materials, colours and care. For 1.4 confirm structured colour and variants against the dark blue description. For 1.7 confirm the proposed title and two-cover package.
- All 14 source photos reproduced the stored full and small WebP files. After activation all 28 public Storage responses matched saved SHA-256 digests. Edge opened all nine detail dialogs and decoded all 14 gallery images. Arrows, indicators and synthetic swipe passed. The existing bracelet gallery order was retained.
- React production build passed. Node frontend tests passed 2/2. Backend suite passed 73/73 across 12 files, including access control, product edits, stock validation and account separation. Anonymous admin request returned 401 and a sampled archived URL returned 404. Admin write coverage used isolated tests. No privileged live admin browser edit was performed.
- Headless Edge on the local build with staging catalogue reads showed nine cards at each width. 1440 and 1024 px showed three columns, 768 and 390 two, 320 one. No horizontal overflow. Category icons and sidebar selection, empty Others, price cap of ₹199 (three results), ascending price order, clearing, search and availability passed. Browser checks used viewport emulation.
- Isolated SQLite shopper tests covered registration, wishlist transfer, cart reload, booking, profile persistence and sign-out. The cart accepted 51 across lines and rejected 89 against 88 with HTTP 409, preserving 51. Simulating zero stock only in the browser disabled the card purchase button and showed Out of stock in details. The compact card itself has no separate sold-out text. UI was left unchanged.
- After browser QA, all five tables matched the post-update snapshot and dependency counts matched the pre-update checks. One existing local customer and one booking remained. No existing cart or wishlist lines or orders were found. No changes to policies, authentication, checkout, payments, production or UI.

## Backup and rollback

Private project directory `server/data/catalogue-backups/<BACKUP_TIMESTAMP>/` contains the verified catalogue backup. The 66-file manifest in verified.json covers pre-change evidence including catalogue.json, storage files, source assets and schema references. Rows and media were checked against repeat reads. stage8-after.json is the separate post-change reference. This backup covers the catalogue only.

1. Pause staging catalogue edits. Confirm the target, take a new snapshot and check each original manifest digest. Compare current rows by ID and update time against stage8-after.json. Stop on drift and reconcile later edits.
2. In a staging transaction restore only the nine original rows' name, price, stock_qty, product_type and status from catalogue.json by ID. Allow computed stock status to regenerate. Restore the three former category names by ID. Leave archives, media, customers and bookings untouched.
3. Verify one active, eight draft and eight archived records, 22 media links, original category IDs and unchanged dependencies before commit. Roll back on mismatch. Refresh the storefront and verify visibility again. No rollback was executed.

## Local startup

Use the existing private staging configuration and installed dependencies. From PowerShell run

```powershell
Set-Location '<REPO_ROOT>'
npm.cmd --prefix client run build
npm.cmd --prefix server run marketplace
```

Open http://127.0.0.1:5052/shop. For admin, run these commands in separate terminals from the same project root and open http://localhost:5175/products.

```powershell
npm.cmd --prefix server run staging:admin
npm.cmd --prefix admin run staging
```

## Stage 9

Ready for migration planning only. Obtain separate authorization, fresh verified SQLite and Supabase backups, identity mapping, RLS checks, a dry run with count and relationship reconciliation, and a tested rollback before migration. No migration or deployment started.
