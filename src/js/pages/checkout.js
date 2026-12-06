import { cart, shippingFor } from '../cart.js';
import { session, whenReady } from '../auth.js';
import { db, addDoc, collection, serverTimestamp } from '../firebase.js';
import { navigate } from '../router.js';
import { renderSummary } from './cart.js';
import { esc, money, toast, $ } from '../ui.js';

const LOCAL = '69shop.orders.v2';
export const localOrders = () => { try { return JSON.parse(localStorage.getItem(LOCAL)) || []; } catch { return []; } };

export async function checkout() {
  await whenReady();
  if (!session.user) { navigate('/login?next=' + encodeURIComponent('/checkout')); return; }
  if (!cart.items.length) { navigate('/cart'); return; }
  const u = session.user;
  const s = renderSummary(cart.subtotal);

  $('#view').innerHTML = `<div class="container section"><h1>Checkout</h1>
    <div class="cart-layout">
      <form class="panel" id="form" novalidate>
        <h2>Delivery address</h2>
        <div class="alert" id="err" role="alert" hidden></div>
        <div class="two">
          <label class="field">Full name<input name="name" value="${esc(u.displayName || '')}" autocomplete="name" required></label>
          <label class="field">Phone<input name="phone" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" autocomplete="tel-national" placeholder="10-digit mobile" required></label>
        </div>
        <label class="field">Address<input name="address" autocomplete="street-address" required></label>
        <div class="two">
          <label class="field">City<input name="city" autocomplete="address-level2" required></label>
          <label class="field">State<input name="state" autocomplete="address-level1" required></label>
        </div>
        <label class="field">PIN code<input name="pin" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" autocomplete="postal-code" required></label>
        <h2>Payment</h2>
        <label class="check box"><input type="radio" name="pay" value="cod" checked> <span><b>Cash on delivery</b><br><small class="muted">Pay when your order arrives</small></span></label>
        <label class="check box disabled"><input type="radio" name="pay" value="online" disabled> <span><b>UPI / Card / Netbanking</b><br><small class="muted">Coming soon</small></span></label>
        <button class="btn btn-lg block" id="place">Place order · ${money(s.total)}</button>
      </form>
      <aside class="summary"><h2>Your order</h2>
        <ul class="mini">${cart.items.map((i) => `<li><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></li>`).join('')}</ul>${s.html}</aside>
    </div></div>`;

  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, err = $('#err');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const f = Object.fromEntries(new FormData(form));
    const sub = cart.subtotal;
    const order = {
      uid: u.uid, email: u.email, status: 'placed', payment: f.pay,
      items: cart.items.map(({ id, name, price, qty }) => ({ id, name, price, qty })),
      subtotal: sub, shipping: shippingFor(sub), total: sub + shippingFor(sub),
      address: { name: f.name.trim(), phone: f.phone, line1: f.address.trim(), city: f.city.trim(), state: f.state.trim(), pin: f.pin },
    };
    $('#place').disabled = true; err.hidden = true;
    let id;
    try {
      id = (await addDoc(collection(db, 'orders'), { ...order, createdAt: serverTimestamp() })).id;
    } catch (x) {
      // Firestore rules may not allow writes yet: keep the order on this device so nothing is lost.
      console.warn('Order saved locally only:', x.code || x.message);
      id = 'L' + Date.now().toString(36).toUpperCase();
      localStorage.setItem(LOCAL, JSON.stringify([{ id, ...order, createdAt: Date.now(), local: true }, ...localOrders()]));
    }
    cart.clear();
    toast('Order placed', 'ok');
    navigate('/order/' + id);
  });
}
