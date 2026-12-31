# MRCAS catalogue review

The approved demo overlay and 108 public WebP derivatives are versioned alongside
the original nine records and 42 image files. A clean checkout can build all 43
pages without Word documents or local SQLite files. Run `npm.cmd --prefix interactive-demo ci`,
`npm.cmd --prefix interactive-demo run build` and `python interactive-demo/pack.py --hostinger`.
The package check rejects a missing overlay, held products and stale bundles.
The extraction steps below are only for a source review or regeneration.

Run from the repository root with Python 3.11+ and Pillow. Put the two reviewed Word files in Downloads or pass `--source` with their directory. Both files are pinned by SHA-256 so changed editions require a new mapping review.

```powershell
python docs/reconcile_catalogue.py
python -B docs/test_reconcile_catalogue.py
python docs/reconcile_catalogue.py --stage-demo
npm.cmd --prefix interactive-demo run build
python interactive-demo/pack.py --hostinger
```

The first command extracts all originals and writes review files under `interactive-demo/publish/catalogue-review/`. It rolls back local candidate rows. Inspect `reconciliation.csv` for decisions and `entries.json` for complete text, file hashes and Word crop coordinates. The five service photos stay separate in `services.json`. Only share the verified demo ZIP. The parent directory contains private review materials.

The staging command writes to a separate SQLite candidate database and adds a generated preview overlay. A repeated import produces zero changes to identical rows. A failed transaction rolls back. Previous SQLite files are backed up as `before-<digest>.sqlite`. To restore, close the importer, preserve the current candidate database, and copy the selected backup to `candidates.sqlite`. For a static rollback restore the previous approved ZIP as a unit. Existing approved JSON, photos, prices and stock stay intact.

## Decisions needed

- The first document matches nine existing IDs through approved entry names and 14 byte-identical original JPEGs. Six price changes await approval. Entry 1.3 repeats the pearl description for a rings photo, 1.6 lacks a price and 1.7 contains `Rs.@20`. Confirm 1.4 colour.
- Of 44 new records, 34 enter the read-only preview. Confirm prices for 2.7, 2.11–16 and 2.33. Resolve the two amounts at 2.29. Confirm the origin of image 2.43 whose drawing description reads “Generated image 1”. Confirm hair clip variants before publication.
- Every new stock value stays unknown. Manual approval must cover availability, physical stock, image permissions and current prices. Some original embedded images have very low resolution. Obtain higher resolution originals for detailed zoom.

## Hosted boundary

This is local candidate staging only. No hosted product or Storage changes occur. After recovery and migration approval, reconcile the candidate IDs against a fresh full catalogue including archived records and SKUs. The public snapshot contains no SKUs. Use the existing authenticated product and media workflows for approved drafts with unknown stock, verify Storage hashes and review inventory synchronization before publication. Keep historical orders unchanged.
