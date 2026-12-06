import { cart, shippingFor, SHIPPING_FREE_ABOVE } from '../cart.js';
import { thumb, money, esc, $ } from '../ui.js';

export function renderSummary(sub) {
  const ship = shippingFor(sub);
  return { ship, total: sub + ship, html: `
    <div class="line"><span>Subtotal</span><span>${money(sub)}</span></div>
    <div class="line"><span>Shipping</span><span>${ship ? money(ship) : 'Free'}</span></div>
    <div class="line total"><span>Total</span><span>${money(sub + ship)}</span></div>` };
}

export function cartPage() {
  const view = $('#view');
  const draw = () => {
    if (!cart.items.length) {
      view.innerHTML = '<div class="container section empty"><h2>Your cart is empty</h2><p class="muted">Looks like you haven\'t added anything yet.</p><a class="btn btn-lg" href="#/shop">Start shopping</a></div>';
      return;
    }
    const s = renderSummary(cart.subtotal);
    const need = SHIPPING_FREE_ABOVE - cart.subtotal;
    view.innerHTML = `<div class="container section"><h1>Shopping cart</h1>
      <div class="cart-layout">
        <ul class="lines">${cart.items.map((i) => `<li class="cart-line">
          <a class="thumb" href="#/product/${esc(i.id)}">${thumb(i)}</a>
          <div class="grow"><a class="card-title" href="#/product/${esc(i.id)}">${esc(i.name)}</a><div class="muted small">${esc(i.category)}</div>
            <button class="link danger" data-rm="${esc(i.id)}">Remove</button></div>
          <div class="qty"><button data-dec="${esc(i.id)}" aria-label="Decrease">−</button><output>${i.qty}</output><button data-inc="${esc(i.id)}" aria-label="Increase">+</button></div>
          <strong>${money(i.price * i.qty)}</strong></li>`).join('')}</ul>
        <aside class="summary"><h2>Order summary</h2>${s.html}
          ${need > 0 ? `<p class="muted small">Add ${money(need)} more for free shipping.</p>` : '<p class="ok small">You get free shipping 🎉</p>'}
          <a class="btn btn-lg block" href="#/checkout">Proceed to checkout</a></aside>
      </div></div>`;
  };
  view.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const line = (id) => cart.items.find((i) => i.id === id);
    if (b.dataset.inc) cart.setQty(b.dataset.inc, line(b.dataset.inc).qty + 1);
    else if (b.dataset.dec) cart.setQty(b.dataset.dec, line(b.dataset.dec).qty - 1);
    else if (b.dataset.rm) cart.remove(b.dataset.rm);
    else return;
    draw();
  };
  draw();
}
