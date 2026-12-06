# Electronics compliance: BIS and WPC in plain language (Derek, 2026-12-06)

**Not legal advice.** The owner should confirm current rules with a lawyer. Lists and rules change; this file does not claim the exact current lists. Always "check the current BIS CRS list" and the current WPC rules before onboarding a product type.

## BIS (Bureau of Indian Standards)
India's national standards body. Under the **Compulsory Registration Scheme (CRS)**, listed electronics must be registered with BIS before they are made, imported or sold. A registered product carries the **BIS standard mark** with a **registration number (R-number, often written "R-4xxxxxxx")**, shown on the product or label. Some other goods use the **ISI mark** (a licence under a standard) instead. Typical electronics that have been on the CRS list include items such as chargers/adapters, power banks, some audio and video equipment, smart watches, LED lighting and some batteries. **Check the current BIS CRS list** for each product type; do not rely on this sentence.

## WPC (Wireless Planning and Coordination)
The WPC wing of the Department of Telecommunications regulates radio spectrum. Devices that transmit radio (Bluetooth, Wi-Fi, cellular, other radio) need **Equipment Type Approval (ETA)** or equivalent authorisation to be sold in India, usually handled by the manufacturer/importer. Typical examples: earbuds and headphones with Bluetooth, smartwatches, Wi-Fi cameras and smart-home devices, wireless speakers, routers. Some low-power licence-exempt bands need an ETA self-declaration rather than a licence. Check the current rules per device.

## Why a marketplace should check
- Selling non-compliant goods is illegal; the marketplace can be treated as a seller or facilitator and be liable.
- Risks: product takedowns, seizure, penalties, payment-gateway or Google/ad account action, and customer safety issues (chargers, batteries).
- Proof protects 69Shop if a regulator or customer complains.

## Recommended process
1. **Onboarding:** each electronics brand supplies, per product, the BIS registration number and/or WPC ETA number where applicable, plus importer/manufacturer name and warranty terms. Brand confirms in the brand agreement that numbers are genuine.
2. **Verification:** an admin checks each number against the public BIS and WPC portals (current lookups), and records who checked and when.
3. **Display:** the verified number appears on the product page (compliance block).
4. **Gate:** a product that needs BIS/WPC cannot be set `active` until `compliance.verified` is true. Products not requiring either are marked "not applicable" by the admin with a note.
5. **Re-check** when a brand changes model, on complaint, and periodically.
6. Do not invent, estimate or copy certificate numbers. If missing, the product stays `draft`.

## Data model fields
On `products/{id}`: `compliance` map `{ bis string?, wpc string?, eprAuthorised bool?, verified bool, verifiedBy string?, verifiedAt ts?, notes string? }` (see DATA-MODEL 2a). Admin-readable; public page shows a badge and number only after `verified`. Also `warranty` map (brand-handled, D13), `gstRate`/`hsn`, `gtin`/`model`.
E-waste/battery (EPR) obligations may also apply to producers/importers; ask the lawyer.

## Open items for owner
- Lawyer to confirm current BIS CRS and WPC requirements, and whether 69Shop is liable as seller (ties to the invoicing question, D13 item 4).
- Who in the team performs admin verification.
