# Design tokens: usage (S1-03, Diana)

Files: `src/css/tokens.css` (variables), `src/css/base.css` (reset, type, focus, `.container`, `.grid`, `.label`, `.numeral`). Preview: `/styleguide.html`.

## Load
```html
<link rel="stylesheet" href="/css/tokens.css"><link rel="stylesheet" href="/css/base.css">
<body data-surface="swiss">
```
Fonts (Google, 2 families only): Inter Tight 500/700, Fraunces italic 400 (load only on pages with an Atelier section).

## Surfaces (D7)
`data-surface="swiss|atelier|showroom"` on `<body>` or a section swaps `--bg`, `--fg`, `--font-display`, `--reveal-duration` and the contrast companions `--fg-muted`, `--accent-text`. Everything else is shared. Cart, checkout, dashboards stay `swiss`. Swiss follows `prefers-color-scheme: dark`; force with `data-theme="light|dark"` on `<html>`.

## Rules
- Text in accent colour uses `--accent-text`, never `--accent` (red fails AA on cream/night). `--accent` is for fills, rules, numerals; text on it is `--on-accent`.
- Terracotta `--accent-2` is fill/large-text only; small text uses `--accent-2-text`.
- Spacing: `--s-1..9` (4px to 128px). Grid: `.grid` with 4/8/12 columns, `--gutter`, `--margin`.
- Radius is `--radius` (0). Hairline `--hairline`, rule colour `--rule`.
- Motion: Swiss uses `--t-fast` + `--ease-cut`; Atelier reveals use `--reveal-duration` + `--ease-soft`, once, never on controls. Reduced motion zeroes all durations.
- Z-index: use `--z-*` only.
