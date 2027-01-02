# MRCAS Bazaar release review · 2 January 2027

**Hold production.** This branch is a candidate for the restricted hosted profile.
It preserves the production startup checks and requires no schema changes for that profile.
No private runtime values belong in Git, a ZIP, a ticket or a chat transcript.

## Evidence and limits

The deployed shop returned HTTP 200 on health and storefront, Supabase mode, both
disable flags true, nine products and zero services. The live entry bundle was
`index-DPPkBHfZ.js`. Neither response identified a commit. Compare hPanel deployment
history with the archive comment and checksum before attributing a release.
Local and staging Supabase URLs matched the live media project. All nine public IDs,
descriptions, categories, prices and quantities matched the configured database and
original demo snapshot. Its full product table had eight additional archived rows,
no drafts and no deleted rows. All 28 image and thumbnail URLs served image headers.

[Catalogue review](catalogue-review-20270102.csv) is a comparison sheet only.
The 34 additions in interactive-demo/catalogue.expanded.json have unknown stock,
demo categories and no existing ID, slug or exact name collision in the 17 rows.
All 150 local image derivatives exist. Ten further source entries were withheld
from the overlay. Follow [source decisions](catalogue-import.md) and
[staging limits](catalogue-verification.md). Confirm physical counts and prices even
on the nine published rows. Never use demonstration quantities as sale authorizations.

The private schedule comes from bazaar.styling in PostgreSQL. The public API filters
on isActive. The repair also excludes demo rows on the hosted path. Local SQLite
contains four demo examples. REST refused the private schema with PGRST106. A
successful health probe tests read access but cannot identify absence, RLS filtering
or inactive rows. [Service review](service-review-20270102.sql) lists the four
original names, artwork paths and descriptions alongside current rows without
writing. Approval, prices, hours and duration cannot be inferred from artwork.

StoreContext uses submissionsDisabled and the readonly Vite mode. The normal
production build is distinct from readonly mode. Production startup requires
DISABLE_SUBMISSIONS=true, DISABLE_PURCHASES=true and COD_CHECKOUT_ENABLED=false.
Changing hPanel flags alone will fail startup. Keep the preview message.
The existing runtime probe permits only restricted runtime membership. The separate
booking_access.sql role requires independent review. Never attach that role to
the current login to bypass startup checks. Native tests use a disposable legacy
fixture with an event table and insert privilege, not the hosted grants.

## Approval checklist and expected evidence

1. In hPanel and Supabase, match the shop project reference, pooler suffix, TLS CA,
   media origin and backup source. Record the current hPanel release ID and commit.
2. Have the catalogue owner sign off names, SKUs, prices, physical stock, media
   rights and target categories. Recheck all IDs, SKUs, archived rows and variants
   in a fresh snapshot. Stage only approved drafts through existing admin tools,
   preserve product IDs and reviews and verify media hashes and stock synchronization.
3. Have an authorized DBA run the read-only service review and compare it with the
   authenticated administrator list. Match aliases and existing bookings before
   reusing IDs. Prepare inactive drafts only for verified missing records after approval.
4. The styling team must approve each description, image, rupee rate, duration,
   working days and IST hours. Review any record-level update against the exact old
   row. Check isActive, non-demo status, priceApproved, durationApproved and valid
   availability. No approval-granting UI or new role was introduced.
5. Obtain explicit booking authorization and a separate reviewed activation release
   covering the startup guard, runtime identity, grants, RLS and booking_events.
   Rehearse with existing login methods, owner isolation and audit events. Confirm
   whether a separate rejection status is required. Current states are Pending,
   Confirmed, Cancelled and Completed.
6. Obtain fresh matched database and Storage backups before writes. Verify decryption
   privately, restore into isolation, reconcile schema, owners, grants, RLS, policies,
   identities, row counts, media hashes and links. Resolve restore errors and record
   recovery approval. Existing checksums alone are insufficient.
7. Approve the delivery tariff, PIN list and area exclusions. Verify the active
   approved draft matches checkout. Keep preview rates out of production.
8. Verify the approved business number privately and test the WhatsApp draft only
   after authorization. Opening a draft must not confirm an order.
9. In each hPanel Node app verify Node 24.16+ below 25, npm run build, npm start,
   the environment in the package manifest, same-origin /api/v1, HTTPS, exact CORS
   origins and the existing Google callback. Preserve disabled SMS OTP and existing
   auth flags. Confirm the branch has no automatic production deployment.
10. No migration for the restricted candidate. Require a reviewed schema diff,
    exact rollback and separate authorization before any later SQL. Never replay
    initialization scripts on a live project.
11. After merge approval, verify remote HEAD, CI and no conflicts. Merge through
    review only. Repackage and retest if the release tree or required commit changes.
12. After distinct deployment approval, upload the matching source ZIP to each
    Node application through hPanel Deployments. Never unpack into public_html.
13. Require HTTPS /api/v1/health 200 with success true and direct SPA deep links.
14. Smoke test approved accounts, Google callbacks, password recovery, session
    persistence, logout and administrator isolation. Do not enable SMS OTP.
15. Compare storefront IDs, galleries, search, filters, product details, wishlist,
    cart and checkout stock against the signed catalogue.
16. Check all four service cards, descriptions, prices and correct media on mobile
    and desktop. Verify closed dates and live available times after activation.
17. Only with authorization submit a designated booking. Check reference, history,
    event trail, administrator visibility and rejection of duplicate or overlapping
    requests. Confirm an unrelated account cannot read or change it.
18. Only with authorization place a designated COD order. Check address, delivery
    charge, inventory, confirmation and history. No online payment test.
19. Require assistant/chat mode ai, provider gemini, correct price, valid product
    link, Tamil follow-up, service availability and safe unrelated-question handling.
20. Verify hPanel rollback can restore the previous known-good builds and settings.
    On failure keep writes closed, revert both apps to their recorded versions,
    then repeat health, authentication, storefront and assistant checks. The local
    04594f97ee1a ZIP passed CRC verification but its deployed identity is unconfirmed.
    For later data changes, retain before-images and inverse updates keyed by ID and
    expected version. Stop on intervening edits. Unpublish new drafts, preserve all
    orders, bookings, media and reviews. Never restore over live data as a shortcut.
