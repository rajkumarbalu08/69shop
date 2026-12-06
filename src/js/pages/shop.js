import { loadProducts, CATEGORIES } from '../data.js';
import { productCard, skeletonGrid, esc, $ } from '../ui.js';

const SORTS = {
  relevance: ['Featured', () => 0],
  'price-asc': ['Price: low to high', (a, b) => a.price - b.price],
  'price-desc': ['Price: high to low', (a, b) => b.price - a.price],
  rating: ['Top rated', (a, b) => b.rating - a.rating],
  discount: ['Biggest discount', (a, b) => (b.mrp - b.price) / (b.mrp || 1) - (a.mrp - a.price) / (a.mrp || 1)],
};

export async function shop({ query }) {
  const view = $('#view');
  const state = { category: query.category || '', q: query.q || '', sort: SORTS[query.sort] ? query.sort : 'relevance', max: Number(query.max) || 0 };

  view.innerHTML = `<div class="container section">
    <div class="section-head"><h1 id="title">Shop</h1><span class="muted" id="count"></span></div>
    <div class="shop-layout">
      <aside class="filters" aria-label="Filters">
        <label class="field">Search<input id="f-q" type="search" placeholder="Search products" value="${esc(state.q)}"></label>
        <fieldset><legend>Category</legend>
          ${['', ...CATEGORIES].map((c) => `<label class="check"><input type="radio" name="cat" value="${esc(c)}" ${c === state.category ? 'checked' : ''}> ${c || 'All'}</label>`).join('')}
        </fieldset>
        <label class="field">Max price<select id="f-max">${[[0, 'Any'], [500, 'Under ₹500'], [1000, 'Under ₹1,000'], [2500, 'Under ₹2,500'], [5000, 'Under ₹5,000']].map(([v, l]) => `<option value="${v}" ${v === state.max ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field">Sort by<select id="f-sort">${Object.entries(SORTS).map(([k, [l]]) => `<option value="${k}" ${k === state.sort ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </aside>
      <div id="results">${skeletonGrid(6)}</div>
    </div></div>`;

  const all = await loadProducts();
  const render = () => {
    const q = state.q.trim().toLowerCase();
    const list = all
      .filter((p) => (!state.category || p.category === state.category)
        && (!state.max || p.price <= state.max)
        && (!q || (p.name + ' ' + p.category + ' ' + p.description).toLowerCase().includes(q)))
      .sort(SORTS[state.sort][1]);
    $('#title').textContent = state.category || 'All products';
    $('#count').textContent = `${list.length} item${list.length === 1 ? '' : 's'}`;
    $('#results').innerHTML = list.length
      ? `<div class="grid">${list.map(productCard).join('')}</div>`
      : `<div class="empty"><h3>No products found</h3><p class="muted">Try a different search or clear the filters.</p><a class="btn" href="#/shop">Clear filters</a></div>`;
  };
  $('#f-q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('#f-max').addEventListener('change', (e) => { state.max = Number(e.target.value); render(); });
  $('#f-sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
  view.querySelectorAll('input[name=cat]').forEach((r) => r.addEventListener('change', (e) => { state.category = e.target.value; render(); }));
  render();
}
