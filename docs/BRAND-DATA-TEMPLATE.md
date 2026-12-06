# What to send per brand (for the owner)

Send one folder (or Drive link) per brand, plus one spreadsheet. Deadline for 5-8 brands: **10 Dec 2026**. Sample shape: `scripts/seed/brands.template.json` and `products.template.json` (fake data, never launch with it).

## A. Brand (one set per brand)
| Item | Format / rule |
|---|---|
| Brand name | Exact spelling as it should appear |
| Logo | PNG or SVG, transparent background, min 512 px wide |
| Banner / hero image | Landscape, min 2000 x 1000 px, JPG/PNG, no text baked in |
| Story text | 80-200 words, plain text, in the brand's voice |
| City | Where the brand is based |
| GST number (GSTIN) | 15 characters; kept private, not shown publicly |
| Contact for orders | Name, phone, email (for order alerts) |
| Shipping policy | Dispatch time, who ships, areas served, charges |
| Returns policy | Window in days, conditions, who pays return shipping |
| Brand login email | Email for the brand dashboard account (invite-only) |

## B. Products (one row per product, 8-15 per brand)
| Column | Rule |
|---|---|
| Product name | Max 140 characters |
| Description | 40-150 words; materials, fit, care |
| Category | One of the agreed categories (Derek will send the list) |
| Price in rupees | Selling price, whole rupees or with paise, e.g. 999 or 999.50 (we store paise) |
| MRP in rupees | Must be equal to or above the price |
| Stock | Whole number, per size/variant |
| Sizes / variants | One line per variant: size or colour, plus a SKU code if you have one |
| Photos | 3-6 per product, square or 4:5, min 1200 px, plain or lifestyle background, JPG/PNG. Name files `product-name-1.jpg`, `-2.jpg` |
| HSN code and GST rate | Needed for manual invoices |
| Weight (grams) | Needed for shipping |

## C. Optional
3D model (GLB, under 1.5 MB) for hero products only.

## Notes
- Photos must be photos the brand owns or has rights to.
- We never publish GSTIN or contact details.
- Anything missing means the product stays a draft and is not shown.
