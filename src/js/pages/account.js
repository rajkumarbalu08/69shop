import { session, whenReady } from '../auth.js';
import { db, collection, getDocs, query, where, getDoc, doc } from '../firebase.js';
import { localOrders } from './checkout.js';
import { logout } from './auth.js';
import { navigate } from '../router.js';
import { esc, money, $ } from '../ui.js';

const when = (t) => { const d = t?.toDate ? t.toDate() : new Date(t || Date.now()); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };

async function fetchOrders(uid) {
  let remote = [];
  try {
    const snap = await getDocs(query(collection(db, 'orders'), where('uid', '==', uid)));
    remote = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn('Orders unavailable remotely:', e.code || e.message); }
  const all = [...remote, ...localOrders().filter((o) => o.uid === uid)];
  return all.sort((a, b) => (b.createdAt?.seconds ?? b.createdAt / 1000 ?? 0) - (a.createdAt?.seconds ?? a.createdAt / 1000 ?? 0));
}

export async function account() {
  await whenReady();
  if (!session.user) { navigate('/login?next=' + encodeURIComponent('/account')); return; }
  const u = session.user;
  $('#view').innerHTML = `<div class="container section"><div class="section-head"><h1>My account</h1><button class="btn btn-ghost btn-sm" id="out">Sign out</button></div>
    <div class="panel"><b>${esc(u.displayName || 'Shopper')}</b><div class="muted">${esc(u.email)}</div></div>
    <h2 class="gap">Your orders</h2><div id="orders"><div class="skel pdp-skel"></div></div></div>`;
  $('#out').onclick = logout;
  const orders = await fetchOrders(u.uid);
  $('#orders').innerHTML = orders.length ? orders.map((o) => `<a class="order" href="#/order/${esc(o.id)}">
      <div><b>#${esc(String(o.id).slice(0, 8).toUpperCase())}</b><div class="muted small">${when(o.createdAt)} · ${o.items.reduce((n, i) => n + i.qty, 0)} item(s)</div></div>
      <span class="pill">${esc(o.status)}</span><strong>${money(o.total)}</strong></a>`).join('')
    : '<div class="empty"><p class="muted">You haven\'t placed any orders yet.</p><a class="btn" href="#/shop">Browse products</a></div>';
}

export async function orderPage({ params }) {
  await whenReady();
  if (!session.user) { navigate('/login?next=' + encodeURIComponent('/order/' + params.id)); return; }
  $('#view').innerHTML = '<div class="container section"><div class="skel pdp-skel"></div></div>';
  let o = localOrders().find((x) => x.id === params.id);
  if (!o) { try { const d = await getDoc(doc(db, 'orders', params.id)); if (d.exists()) o = { id: d.id, ...d.data() }; } catch { /* denied */ } }
  if (!o || o.uid !== session.user.uid) { $('#view').innerHTML = '<div class="container section empty"><h2>Order not found</h2><a class="btn" href="#/account">My orders</a></div>'; return; }
  const a = o.address;
  $('#view').innerHTML = `<div class="container section narrow">
    <div class="success"><div class="tick">✓</div><h1>Thank you, your order is placed</h1><p class="muted">Order #${esc(String(o.id).slice(0, 8).toUpperCase())} · ${when(o.createdAt)}</p>
    ${o.local ? '<p class="warn small">Saved on this device. It will sync once order syncing is enabled for your account.</p>' : ''}</div>
    <div class="panel"><h2>Items</h2><ul class="mini">${o.items.map((i) => `<li><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></li>`).join('')}</ul>
      <div class="line"><span>Shipping</span><span>${o.shipping ? money(o.shipping) : 'Free'}</span></div>
      <div class="line total"><span>Total (${o.payment === 'cod' ? 'Cash on delivery' : 'Paid'})</span><span>${money(o.total)}</span></div></div>
    <div class="panel"><h2>Delivering to</h2><p>${esc(a.name)} · ${esc(a.phone)}<br>${esc(a.line1)}, ${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}</p></div>
    <div class="row"><a class="btn" href="#/shop">Continue shopping</a><a class="btn btn-ghost" href="#/account">All orders</a></div></div>`;
}
