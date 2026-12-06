# Seed script (Derek, 6 Dec 2026)

`scripts/seed/seed.mjs` checks the brand and product seed files and prints the documents it **would** write. It has no dependencies (Node 22) and makes **no network or cloud calls**.

## Usage
```
node scripts/seed/seed.mjs                                  # dry run, JSON to stdout
node scripts/seed/seed.mjs --out scripts/seed/out/plan.json # dry run, JSON to file (scripts/seed/out/ is gitignored)
node scripts/seed/seed.mjs --brands <file> --products <file>
node scripts/seed/seed.mjs --commit                         # refuses: "not implemented: needs owner approval and Dax"
```
Defaults: `scripts/seed/brands.template.json` and `scripts/seed/products.template.json`. Warnings and errors go to stderr.
Exit codes: 0 = valid; 1 = validation errors (nothing written); 2 = bad arguments or unreadable/invalid JSON; 3 = `--commit` refused.

## The shop2 rule (D12)
All seed data goes to the **named** Firestore database `shop2` in project `shop69-1`, **never `(default)`**. The `(default)` database still holds the old platform's data. Any future write mode must call `getFirestore(app, 'shop2')`. If the id is left out, writes silently go to `(default)`. A write mode needs the owner's approval and Dax. Until then, `--commit` only exits with an error.

## What it checks (docs/DATA-MODEL.md, docs/CATEGORIES.md)
- Keys starting with `_` are ignored at any depth.
- Brands: required strings, `id`/`slug` are lowercase-hyphen slugs and unique, `status` is pending|active|suspended, `story` is 5000 characters or fewer, `policy {shipping, returns}`. `gstin` is allowed only in `private`, which is written to `brands/{id}/private/details` (D10, 15 characters, no other fields).
- Products: required strings, unique `id`, slug unique per brand, `brandId` exists in the brands file, `status` is draft|active, 1 to 10 images, variants with unique `sku`, integer `stock` >= 0, and `size` or `attrs`.
- Money: templates use `priceRupees`/`mrpRupees` (at most 2 decimals). These are converted to integer paise (x100) as `price`/`mrp`, and `mrp >= price`. Raw `price`/`mrp` in a template is rejected.
- Category: must be a leaf slug of the five launch categories (clothing, footwear, beauty-grooming, home-living) or `electronics`. Later-list slugs such as `gadgets` are rejected.
- Electronics: exactly one group tag (audio, mobiles-accessories, computing, cameras, smart-home, wearables) and `warranty.type` must be `brand` (D13). A missing warranty is an error for `active` products and a warning for `draft`.
- GST: the script never sets or defaults `gstRate`. If a template supplies one, it is passed through with a warning that a CA must confirm it.
- Timestamps are shown as `{"__serverTimestamp": true}` placeholders.
