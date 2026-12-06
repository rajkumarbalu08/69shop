# Design tokens: usage (S1-03, Diana)

Files: `src/css/tokens.css` (variables), `src/css/base.css` (reset, type, focus, `.container`, `.grid`, `.label`, `.numeral`), `src/css/components.css` (S1-06 components), `src/js/nav.js` (mobile menu). Preview: `/styleguide.html`.

## Load
```html
<link rel="stylesheet" href="/css/tokens.css"><link rel="stylesheet" href="/css/base.css"><link rel="stylesheet" href="/css/components.css">
<script src="/js/nav.js" defer></script>
<body data-surface="swiss">
```
Fonts (Google, 2 families only): Inter Tight 500/700, Fraunces italic 400 (load only on pages with an Atelier section).

## Surfaces (D7)
`data-surface="swiss|atelier|showroom"` on `<body>` or a section swaps `--bg`, `--fg`, `--font-display`, `--reveal-duration` and the contrast companions `--fg-muted`, `--accent-text`. Everything else is shared. Cart, checkout, dashboards stay `swiss`. **Light-only for launch (owner decision): no `prefers-color-scheme` or `data-theme` handling; `:root` sets `color-scheme: light`.** Showroom is a dark design surface (sets `color-scheme: dark` locally), not a user mode.

## Rules
- Text in accent colour uses `--accent-text`, never `--accent` (red fails AA on cream/night). `--accent` is for fills, rules, numerals; text on it is `--on-accent`.
- Terracotta `--accent-2` is fill/large-text only; small text uses `--accent-2-text`.
- Spacing: `--s-1..9` (4px to 128px). Grid: `.grid` with 4/8/12 columns, `--gutter`, `--margin`.
- Radius is `--radius` (0). Hairline `--hairline`, rule colour `--rule`.
- Motion: Swiss uses `--t-fast` + `--ease-cut`; Atelier reveals use `--reveal-duration` + `--ease-soft`, once, never on controls. Reduced motion zeroes all durations.
- Z-index: use `--z-*` only.

## Components (S1-06): `components.css`
Layout: `.container`, `.grid` + `.col` with `.m-1..8` (>=48em, of 8) and `.d-1..12` (>=64em, of 12); full width below. Header `.site-header` (+ `.nav-toggle`, `#site-menu`; menu is visible without JS, `nav.js` adds `.js` and toggles `aria-expanded`, Esc/outside click close). Footer `.site-footer`. Buttons `.btn` + `--secondary|--text|--icon`, `disabled`/`aria-disabled`, `.is-loading` + `aria-busy`. Forms `.field`, `.input`, `.select`, `.check`, `.stepper`, error via `aria-invalid="true"` + `.field__error`. `.brand-card` (put in `data-surface="atelier"`), `.product-card` (`.price`, `.mrp`, quick-add `.btn`), `.badge`, `.breadcrumb`, `.index-list`, `.section-head`, `.toast`, `.skeleton`.
Everything uses tokens only; targets >= 44px; motion is hard-cut and zeroed under reduced motion.
