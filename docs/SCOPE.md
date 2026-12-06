# 69Shop.in: Scope for 23 Dec 2026 launch (Derek, 6 Dec 2026)

Model: curated, brands-only marketplace, India. Payments and shipping are built last (16-19 Dec). Anything not listed under Must is at risk by default.

## 1. MoSCoW

### Must (no launch without these)
- Design system: shared tokens, Swiss grid base, responsive, WCAG AA, reduced-motion support.
- Landing page (Swiss base, one editorial/Atelier band, hero numerals).
- Brand directory + brand page (Atelier surface): story, hero image, product grid.
- Category/listing page with filter (brand, category, price) and sort. Client-side filtering over pre-fetched JSON/Firestore, no search backend.
- Product page: gallery, price, size/variant, add to cart, brand link, JSON-LD.
- Cart (localStorage, synced to Firestore for logged-in users) and checkout (address, order summary).
- Auth: email+password and Google sign-in; roles shopper / brand / admin (custom claims).
- Payments: one gateway (Razorpay), server-verified via a Cloud Function webhook. COD optional (see questions).
- Shipping: one aggregator (Shiprocket) OR flat-rate with manual brand fulfilment (see questions). Default: manual fulfilment + tracking number entry by brand.
- Orders: order per brand split from one checkout, order history for shopper, order list + status update for brand.
- Brand dashboard (minimal): own products CRUD (name, price, stock, images), own orders, mark shipped.
- Admin (minimal): approve/suspend brands, view all orders, edit homepage featured list.
- Static pages: About, Contact, Shipping and returns, Privacy, Terms, brand-seller terms (owner/legal must supply text).
- SEO: real URLs per brand/product, sitemap.xml, robots.txt, meta/OG, JSON-LD (Product, Organization, BreadcrumbList).
- Security rules + tests, Tess sign-off, Core Web Vitals green on mobile.
- Coming Soon stays on live until owner go/no-go.

### Should (cut first if slipping at 16 Dec)
- 3D Showroom entry page with 3-5 hero products (lazy, desktop only, static fallback). See DECISIONS D5.
- Wishlist (login required).
- Blog with 5-6 seeded posts (Blake) using the Atelier surface.
- Site search box (client-side index of name/brand/category).
- Order confirmation + shipping emails (Firebase Extension "Trigger Email" or Resend through a Function).
- Brand onboarding application form (lands in Firestore for admin).

### Could (only if ahead of schedule)
- Reviews/ratings (admin-moderated), coupon codes, recently viewed, brand-level analytics, slow image-reveal polish on all brand pages, Hindi copy, PWA install.

### Won't (not for 23 Dec)
- Individual sellers, multi-currency/international shipping, returns/refund self-service portal (handled manually by email), seller payouts automation (manual settlement initially), commissions engine UI, mobile apps, chat, recommendations/AI, loyalty, GST invoice automation (manual for launch, flagged as risk), 3D on product pages generally, 3D configurators.

## 2. Content floor for launch
Launch with 5-8 verified brands and 40-80 products. A marketplace with fewer than 5 brands looks empty; owner must supply brands (see questions). Seed data via script, not hand entry.

## 3. Cut line and schedule guards
- 16 Dec checkpoint: Must items for browse + product + cart done, else drop all Should.
- 19 Dec: payments and shipping working end-to-end in test mode on a preview channel, else switch to "pre-order / enquiry" fallback or COD + manual shipping.
- 22 Dec: feature freeze since 19 Dec; only bug fixes. Go/no-go on 22 Dec evening.
