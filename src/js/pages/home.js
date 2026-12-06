import { loadProducts, CATEGORIES } from '../data.js';
import { productCard, skeletonGrid, $ } from '../ui.js';

const ICON = { Electronics: '🎧', Fashion: '👕', Home: '🏠', Beauty: '✨', Sports: '🏋️', Books: '📚' };

export async function home() {
  const view = $('#view');
  view.innerHTML = `
    <section class="hero">
      <div class="container hero-inner">
        <div>
          <p class="eyebrow">India's marketplace</p>
          <h1>Everything you need, delivered to your door.</h1>
          <p class="lead">Genuine products, honest prices and free delivery over ₹999. Pay on delivery or online.</p>
          <div class="row"><a class="btn btn-lg" href="#/shop">Shop now</a><a class="btn btn-ghost btn-lg" href="#/shop?sort=discount">Today's deals</a></div>
        </div>
        <ul class="hero-points">
          <li><b>Free shipping</b><span>on orders over ₹999</span></li>
          <li><b>7-day returns</b><span>no questions asked</span></li>
          <li><b>Secure checkout</b><span>Cash on delivery available</span></li>
        </ul>
      </div>
    </section>
    <section class="container section">
      <h2>Shop by category</h2>
      <div class="cats">${CATEGORIES.map((c) => `<a class="cat" href="#/shop?category=${encodeURIComponent(c)}"><span>${ICON[c] || '🛍️'}</span>${c}</a>`).join('')}</div>
    </section>
    <section class="container section"><div class="section-head"><h2>Top rated</h2><a href="#/shop?sort=rating">View all →</a></div><div id="top">${skeletonGrid(4)}</div></section>
    <section class="container section"><div class="section-head"><h2>Biggest discounts</h2><a href="#/shop?sort=discount">View all →</a></div><div id="deals">${skeletonGrid(4)}</div></section>`;

  const all = await loadProducts();
  const pct = (p) => (p.mrp > 0 ? 1 - p.price / p.mrp : 0);
  const grid = (list) => `<div class="grid">${list.slice(0, 4).map(productCard).join('')}</div>`;
  $('#top').innerHTML = grid([...all].sort((a, b) => b.rating - a.rating));
  $('#deals').innerHTML = grid([...all].sort((a, b) => pct(b) - pct(a)));
}
