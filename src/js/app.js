import { route, start, navigate } from './router.js';
import { cart } from './cart.js';
import { onAuth } from './auth.js';
import { loadProducts } from './data.js';
import { home } from './pages/home.js';
import { shop } from './pages/shop.js';
import { product } from './pages/product.js';
import { cartPage } from './pages/cart.js';
import { checkout } from './pages/checkout.js';
import { account, orderPage } from './pages/account.js';
import { authPage } from './pages/auth.js';
import { toast, $, $$ } from './ui.js';

const titled = (fn, title) => async (ctx) => { document.title = title + ' · 69Shop.in'; window.scrollTo(0, 0); await fn(ctx); $('#view')?.focus({ preventScroll: true }); };

route('/', titled(home, 'Home'));
route('/shop', titled(shop, 'Shop'));
route('/product/:id', titled(product, 'Product'));
route('/cart', titled(cartPage, 'Cart'));
route('/checkout', titled(checkout, 'Checkout'));
route('/account', titled(account, 'Account'));
route('/order/:id', titled(orderPage, 'Order'));
route('/login', titled((c) => authPage(c, 'login'), 'Sign in'));
route('/signup', titled((c) => authPage(c, 'signup'), 'Create account'));
route('/404', titled(() => { $('#view').innerHTML = '<div class="container section empty"><h1>Page not found</h1><a class="btn" href="#/">Go home</a></div>'; }, 'Not found'));

// Header: cart badge, account link, search, mobile menu.
cart.subscribe(() => { const n = cart.count; const b = $('#cart-count'); b.textContent = n; b.hidden = n === 0; });
onAuth((u) => { $('#acct-label').textContent = u ? (u.displayName || 'Account').split(' ')[0] : 'Sign in'; $('#acct').href = u ? '#/account' : '#/login'; });
$('#search').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#search input').value.trim(); navigate('/shop' + (q ? '?q=' + encodeURIComponent(q) : '')); });
$('#menu').addEventListener('click', () => { const open = document.body.classList.toggle('nav-open'); $('#menu').setAttribute('aria-expanded', open); });
$('#year').textContent = new Date().getFullYear();

// Global "Add to cart" buttons rendered inside product cards.
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  const p = (await loadProducts()).find((x) => x.id === b.dataset.add);
  if (p) { cart.add(p); toast(`Added “${p.name}”`, 'ok'); }
});

start((path) => {
  document.body.classList.remove('nav-open');
  $$('.nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('href').slice(1) === path || (path.startsWith('/shop') && a.getAttribute('href') === '#/shop')));
});
