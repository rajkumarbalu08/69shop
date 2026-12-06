// Cart persisted in localStorage; subscribers are notified on every change.
const KEY = '69shop.cart.v2';
const subs = new Set();
let items = [];
try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { items = []; }

const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode */ }
  subs.forEach((fn) => fn(items));
};

export const cart = {
  get items() { return items; },
  get count() { return items.reduce((n, i) => n + i.qty, 0); },
  get subtotal() { return items.reduce((n, i) => n + i.price * i.qty, 0); },
  subscribe(fn) { subs.add(fn); fn(items); return () => subs.delete(fn); },
  add(p, qty = 1) {
    const line = items.find((i) => i.id === p.id);
    if (line) line.qty = Math.min(line.qty + qty, p.stock || 99);
    else items.push({ id: p.id, name: p.name, price: p.price, image: p.image || '', category: p.category, qty: Math.min(qty, p.stock || 99) });
    save();
  },
  setQty(id, qty) {
    const line = items.find((i) => i.id === id);
    if (!line) return;
    if (qty <= 0) items = items.filter((i) => i.id !== id); else line.qty = Math.min(qty, 99);
    save();
  },
  remove(id) { items = items.filter((i) => i.id !== id); save(); },
  clear() { items = []; save(); },
};

export const SHIPPING_FREE_ABOVE = 999;
export const SHIPPING_FEE = 49;
export const shippingFor = (subtotal) => (subtotal === 0 || subtotal >= SHIPPING_FREE_ABOVE ? 0 : SHIPPING_FEE);
