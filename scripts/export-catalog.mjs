// STUB. Not implemented, not run, uses no credentials.
//
// Purpose (DECISIONS D3, DATA-MODEL section 4): export a public-safe catalog snapshot from Firestore
// (named database `shop2`, never the old (default) database) to data/catalog.json for scripts/build.mjs.
//
// Planned behaviour, run by Dax/owner before a build, with Admin SDK credentials supplied by the
// runner's environment (NEVER committed, never written to the repo):
//   brands   where status == "active"  -> { slug, name, story, logo, heroImage, city, updatedAt }
//            (exclude gstin, ownerUid, policy, anything under brands/{id}/private)
//   products where status == "active" and brand active
//            -> { slug, brandSlug, name, description, category, price (int paise), mrp, images[],
//                 inStock (any variant stock > 0), tags?, updatedAt }
//            (variants without live stock, model3d)
//   featured/home -> { productIds, brandIds }
// Output shape must match data/catalog.sample.json, with top-level "sample": false.
// Must fail on duplicate slugs. Never reads users, carts, checkouts or orders.

console.error('export-catalog.mjs is a stub: not implemented. See the header comment and docs/build/PRERENDER.md.');
process.exit(1);
