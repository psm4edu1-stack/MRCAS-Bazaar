# MRCAS Bazaar implementation and QA report

27 December 2026 • Local integration • Production release pending

## Approach

Inspected the existing working tree, including untracked source, before changing it. Kept the Express, React, Vite, Supabase and SQLite architecture. Backed up both source trees and the original SQLite store, integrated the visual reference with existing business logic, extended server checks, rehearsed transfer preparation and tested the resulting builds. The private product review folder was separately archived. Secret environment files were excluded.

The local backup directory is %LOCALAPPDATA%/MRCAS-backups/20261227-043454. The source ZIP passed its CRC check. The online SQLite snapshot matched the source logical dump and passed integrity and foreign-key checks. The original snapshot had one shopper, one appointment, four services and empty cart and wishlist tables. No customer information is included here. Keep the directory private.

## Implementation

- The continuous React page uses the reference hero arrangement, typography, colours, service artwork, product cards and footer with the existing brand asset. Existing product, maker, custom order, cart, login, wishlist and account routes remain accessible. Visual sign-off for the existing logo is pending.
- The existing marketplace API supplies the catalogue. Search, category, price, availability and sort controls use URL state. Galleries support multiple photos, arrow buttons, touch and keyboard controls. Product dialogs include quantity and available variants. Overlapping catalogue refreshes are suppressed. Timeouts trigger subsequent polling.
- Shopper authentication retains the existing local password and expiring session system. Profile name and mobile are optional until saved. The account shows requests. Wishlist transfer updates the cart and removes the wish within one SQLite transaction. Cart writes recheck session validity after the catalogue read.
- Guests can inspect service information. The booking workflow requires sign-in, prefills saved details and records a Pending reference. The server rejects blocked dates, duplicate owner requests and conflicts with confirmed appointments. Confirmation is serialized in SQLite. Scheduling assumes one capacity per service. If duration is unknown, another appointment for the same service on that date is conservatively treated as conflicting. Review capacity with the institution.
- The separate admin application retains Supabase sign-in, server role checks and management screens. Changes include a duration field, booking search, status filter, refresh on focus and periodic polling, a database-backed booking count and authentication rate limits. The admin remember-me option defaults off. A live privileged admin session was not used.
- SQLite schema initialization adds shopper_profiles on next startup. No live schema migration, publication, deployment or payment enablement took place.

## Catalogue reconciliation

The staging read returned nine active records, three categories and ten product images. Eight records explicitly carry the Demo label. Only the crystal bracelet set matches the supplied nine-item list by name. The private local review folder contains nine templates and fourteen photographs but lacks prices and inventory. Preserve the existing records. Obtain approved prices, stock, category mappings and photo permissions before publishing any replacements. The active storefront may therefore show sample listings. The four SQLite services are marked demo. Their approved terms, operating hours and staffing are outstanding. Appointment requests do not guarantee a slot. The contact section labels the general college contact.

## Evidence

| Check | Result |
| --- | --- |
| Existing backend Vitest suite | 73 passed across 12 files, with additional assertions in existing cases |
| Client normalization suite | 2 passed |
| Reference demo tests | 5 passed |
| Vite production builds | Client and admin passed |
| Edge headless | Passed at widths 320, 390, 768, 1024 and 1440 pixels for page width, sticky header and hero grid |
| Customer browser journey | Navigation, search, availability and sort controls, modal gallery, registration, wishlist transfer, cart reload, pending booking, account history, profile persistence and logout passed |
| Server tests | Included account isolation, guest rejection, stock, wishlist transfer, duplicate requests, overlapping confirmations, authorization and simulated publishing |
| Offline preparation | Verified private snapshot and record counts. Synthetic identity mapping excluded password material |
| Local PostgreSQL 18 rehearsal | Synthetic shopper and profile loaded against mock Auth tables, validations completed and transaction rolled back |

The browser run used a fresh temporary SQLite store and read the configured staging catalogue. One or more earlier runs timed out fetching staging data. The final run passed. Results do not certify network reliability, live RLS policies, a full restore, admin browser workflows, iOS Safari, Android hardware, assistive technologies or all price filter combinations. The SQL rehearsal did not test production privileges or every record type.

## Repeat verification

Use Node 24 from the application root. Browser checks need Microsoft Edge, the configured staging files and a separately installed playwright-core package. Set PLAYWRIGHT_CORE to its absolute module directory if installed outside the project. The current browser test selects the crystal bracelet listing and needs its two photos and stock to remain available.

```powershell
node --test client/src/services/storefront.test.js
npm.cmd --prefix server test
npm.cmd --prefix client run build
npm.cmd --prefix admin run build
node qa/storefront.mjs
```

The [release runbook](release.md) covers deployment preparation, account mapping, backups, the proposed RLS model and rollback. Production remains gated by authoritative inventory, approved service terms, deployment origins, verified remote backup and restore, recovery configuration and explicit release approval. No SQLite shopper password recovery is available.
