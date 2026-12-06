export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const discount = (p) => (p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0);

const HUES = { Electronics: 215, Fashion: 330, Home: 35, Beauty: 350, Sports: 150, Books: 265, Other: 200 };
export function thumb(p) {
  if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`;
  const h = HUES[p.category] ?? 200;
  return `<div class="ph" style="--h:${h}" role="img" aria-label="${esc(p.name)}"><span>${esc(p.name.trim()[0] || '•')}</span></div>`;
}

export const stars = (r) =>
  `<span class="stars" aria-label="${r.toFixed(1)} out of 5"><i style="--pct:${Math.max(0, Math.min(100, (r / 5) * 100))}%"></i></span>`;

export function productCard(p) {
  const off = discount(p);
  return `<article class="card">
    <a class="card-media" href="#/product/${esc(p.id)}" aria-label="${esc(p.name)}">${thumb(p)}${off ? `<span class="badge">-${off}%</span>` : ''}</a>
    <div class="card-body">
      <span class="muted small">${esc(p.category)}</span>
      <a class="card-title" href="#/product/${esc(p.id)}">${esc(p.name)}</a>
      <div class="rate">${stars(p.rating)} <span class="muted small">(${p.reviews.toLocaleString('en-IN')})</span></div>
      <div class="price-row"><strong>${money(p.price)}</strong>${off ? `<s class="muted small">${money(p.mrp)}</s>` : ''}</div>
      <button class="btn btn-sm" data-add="${esc(p.id)}" ${p.stock < 1 ? 'disabled' : ''}>${p.stock < 1 ? 'Out of stock' : 'Add to cart'}</button>
    </div>
  </article>`;
}

let toastTimer;
export function toast(msg, kind = '') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), 2600);
}

export const skeletonGrid = (n = 8) =>
  `<div class="grid">${'<div class="card skel"><div class="card-media"></div><div class="card-body"><i></i><i></i><i></i></div></div>'.repeat(n)}</div>`;
