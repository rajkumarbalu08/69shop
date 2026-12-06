import { getProduct, loadProducts } from '../data.js';
import { cart } from '../cart.js';
import { navigate } from '../router.js';
import { productCard, thumb, stars, money, discount, esc, toast, $ } from '../ui.js';

export async function product({ params }) {
  const view = $('#view');
  view.innerHTML = '<div class="container section"><div class="skel pdp-skel"></div></div>';
  const p = await getProduct(params.id);
  if (!p) { view.innerHTML = '<div class="container section empty"><h2>Product not found</h2><a class="btn" href="#/shop">Back to shop</a></div>'; return; }
  const off = discount(p);
  const low = p.stock > 0 && p.stock <= 10;

  view.innerHTML = `<div class="container section">
    <nav class="crumbs"><a href="#/">Home</a> / <a href="#/shop?category=${encodeURIComponent(p.category)}">${esc(p.category)}</a> / <span>${esc(p.name)}</span></nav>
    <div class="pdp">
      <div class="pdp-media">${thumb(p)}</div>
      <div class="pdp-info">
        <h1>${esc(p.name)}</h1>
        <div class="rate">${stars(p.rating)} <span class="muted">${p.rating.toFixed(1)} · ${p.reviews.toLocaleString('en-IN')} reviews</span></div>
        <div class="price-row big"><strong>${money(p.price)}</strong>${off ? `<s class="muted">${money(p.mrp)}</s><span class="badge inline">-${off}%</span>` : ''}</div>
        <p class="muted small">Inclusive of all taxes</p>
        <p>${esc(p.description)}</p>
        <p class="${p.stock < 1 ? 'danger' : low ? 'warn' : 'ok'}">${p.stock < 1 ? 'Out of stock' : low ? `Only ${p.stock} left` : 'In stock'}</p>
        <div class="row">
          <div class="qty" role="group" aria-label="Quantity"><button type="button" id="dec" aria-label="Decrease">−</button><output id="q">1</output><button type="button" id="inc" aria-label="Increase">+</button></div>
          <button class="btn btn-lg" id="add" ${p.stock < 1 ? 'disabled' : ''}>Add to cart</button>
          <button class="btn btn-ghost btn-lg" id="buy" ${p.stock < 1 ? 'disabled' : ''}>Buy now</button>
        </div>
        <ul class="assure"><li>Free delivery over ₹999</li><li>7-day easy returns</li><li>Cash on delivery</li></ul>
      </div>
    </div>
    <div class="section"><h2>You may also like</h2><div class="grid" id="related"></div></div></div>`;

  let qty = 1;
  const set = (n) => { qty = Math.max(1, Math.min(n, p.stock || 1, 99)); $('#q').textContent = qty; };
  $('#dec').onclick = () => set(qty - 1);
  $('#inc').onclick = () => set(qty + 1);
  $('#add').onclick = () => { cart.add(p, qty); toast('Added to cart', 'ok'); };
  $('#buy').onclick = () => { cart.add(p, qty); navigate('/checkout'); };

  const rel = (await loadProducts()).filter((x) => x.id !== p.id && x.category === p.category).slice(0, 4);
  $('#related').innerHTML = rel.map(productCard).join('') || '<p class="muted">No related products yet.</p>';
}
