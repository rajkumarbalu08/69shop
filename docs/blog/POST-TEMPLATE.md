# Blog post template (for the build script)

One file per post: `docs/blog/posts/<slug>.md` (proposed; Diana/Derek to confirm the build path). Output URL: `/blog/<slug>/`. Atelier surface. Pre-rendered HTML (no client-only rendering, per D3).

## Front-matter (YAML)
```yaml
---
title: "Sentence-case headline, under 60 chars"        # required, becomes H1 and <title>
slug: "lowercase-hyphenated"                            # required, unique, a-z 0-9 and -, max 60
description: "Meta description, 155 characters max."    # required, used for meta + OG
category: "brand-story"                                 # brand-story | guide | trend | announcement
author: "Blake, 69Shop Editorial"                       # required
date: 2026-12-18                                        # ISO date; future date = not built (draft)
status: "draft"                                         # draft | review | approved | published
hero_image: "/assets/blog/<slug>/hero.jpg"              # 1600x900 min, JPG/WebP
hero_alt: "Describes the image, not 'hero'"             # required, WCAG AA
hero_credit: ""                                         # optional photo credit
read_minutes: 4                                         # optional, build may compute
related_brands: []                                      # brand slugs, link to /brands/<slug>/
related_products: []                                    # "<brand>/<product-slug>", link to /p/<brand>/<product-slug>/
related_categories: []                                  # category slugs, link to /c/<category>/
verify: []                                              # open [VERIFY] items; must be empty to publish
---
```
Build rules: fail if `description` > 155 chars, `slug` duplicates, `hero_alt` empty, `status: published` with non-empty `verify`, or any `[VERIFY]` text remains in the body. Emit JSON-LD `BlogPosting` + `BreadcrumbList` (Sofia).

## Body structure (Markdown)
```md
> Standfirst: one or two sentences. What this is and why it matters.

## First H2 (the point, stated early)
Short paragraphs. 1-3 sentences.

## H2 ...
Optional: ![alt text](/assets/blog/<slug>/img-2.jpg "Caption")
Optional pull quote: > "Quote." , Name, role [VERIFY]

## Where to go next
- [Brand name](/brands/<slug>/)
- [Category](/c/<category>/)

<!-- cta: one line, one link -->
```
Supported elements: H2/H3, paragraphs, bullet and numbered lists, blockquote (rendered as pull quote), images with caption, internal links, tables (guides only). No raw HTML, no embeds, no inline scripts.

## Pre-publish checklist
- [ ] Title, slug, description (<=155) set
- [ ] All `[VERIFY]` resolved, `verify: []`
- [ ] Hero image rights confirmed, alt text written
- [ ] Every brand/product link resolves on the preview
- [ ] Voice check against VOICE.md banned list
- [ ] Owner approval recorded; Tess signs off preview; Sofia checks rendered HTML
