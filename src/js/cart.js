/* 69Shop cart (S1-11). Static sample data, state in localStorage (try/catch). No libraries. All items/prices are SAMPLE. */
(function () {
  var KEY = 'shop69.cart.v1', FREE_AT = 999; /* free-shipping threshold from docs/PLAN.md; flat fee still a placeholder */
  var CATALOG = {
    s1: { brand: 'Sample Brand 01', name: 'Sample Product 01', price: 1400, mrp: 2000 },
    s2: { brand: 'Sample Brand 01', name: 'Sample Product 02', price: 900, mrp: 1200 },
    s3: { brand: 'Sample Brand 02', name: 'Sample Product 03', price: 650, mrp: 800 },
    s4: { brand: 'Sample Brand 03', name: 'Sample Product 04', price: 2200, mrp: 2500 }
  };
  var mem = [], MAX_QTY = 10; /* BUG-017: qty must be a whole number 1..MAX_QTY (same cap as the stepper and nav.js) */
  function load() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v.filter(function (l) { return l && CATALOG[l.id] && Number.isInteger(l.qty) && l.qty > 0; })
        .map(function (l) { return { id: l.id, size: typeof l.size === 'string' ? l.size : '', qty: Math.min(MAX_QTY, l.qty) }; }) : [];
    }
    catch (e) { return mem; }
  }
  function save(lines) { mem = lines; try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) {} paint(); }
  function inr(n) { return '₹' + n.toLocaleString('en-IN'); }
  function count() { return load().reduce(function (a, l) { return a + l.qty; }, 0); }
  function paint() { var n = count(); document.querySelectorAll('.nav-cart__n').forEach(function (el) { el.textContent = n; el.setAttribute('data-n', n); }); }
  function add(id, size, qty) {
    var lines = load(), hit = lines.filter(function (l) { return l.id === id && l.size === size; })[0];
    if (hit) hit.qty = Math.min(MAX_QTY, hit.qty + (qty || 1)); else lines.push({ id: id, size: size || '', qty: Math.min(MAX_QTY, qty || 1) });
    save(lines);
  }
  /* one totals rule for bag and checkout (SAMPLE: flat fee and threshold are placeholders, see docs/PAYMENTS.md) */
  function totals(lines) { var sub = 0, mrp = 0; (lines || load()).forEach(function (l) { var p = CATALOG[l.id]; sub += p.price * l.qty; mrp += p.mrp * l.qty; }); var ship = !sub || sub >= FREE_AT ? 0 : 99; return { sub: sub, mrp: mrp, ship: ship, total: sub + ship }; }
  window.Shop69Cart = { add: add, count: count, catalog: CATALOG, inr: inr, lines: load, totals: totals };

  var root = document.getElementById('cart-root');
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function render() {
    paint();
    var lines = load();
    var live = document.getElementById('cart-live');
    if (!root) return;
    root.textContent = '';
    if (!lines.length) {
      var em = el('div', 'empty');
      em.appendChild(el('p', 'numeral', '0')).setAttribute('aria-hidden', 'true');
      em.appendChild(el('h2', null, 'Your bag is empty'));
      em.appendChild(el('p', 'muted', 'Add a sample product to see how the bag works.'));
      var a = el('a', 'btn', 'Continue shopping'); a.href = '/landing.html'; em.appendChild(a);
      root.appendChild(em); return;
    }
    var groups = {}, tt = totals(lines), sub = tt.sub, mrp = tt.mrp, ship = tt.ship;
    lines.forEach(function (l, i) { var p = CATALOG[l.id]; (groups[p.brand] = groups[p.brand] || []).push([l, i, p]); });
    var grid = el('div', 'grid'), left = el('div', 'col m-8 d-8'), right = el('div', 'col m-8 d-4');
    var s = el('div', 'ship'), left_msg = sub >= FREE_AT ? 'You have free shipping (sample threshold).' : 'Add ' + inr(FREE_AT - sub) + ' more for free shipping (sample threshold).';
    s.appendChild(el('p', null, left_msg));
    var m = el('div', 'meter'); m.setAttribute('role', 'progressbar'); m.setAttribute('aria-label', 'Progress to free shipping');
    m.setAttribute('aria-valuemin', 0); m.setAttribute('aria-valuemax', FREE_AT); m.setAttribute('aria-valuenow', Math.min(sub, FREE_AT));
    var bar = el('span'); bar.style.width = Math.min(100, Math.round(sub / FREE_AT * 100)) + '%'; m.appendChild(bar); s.appendChild(m); left.appendChild(s);
    Object.keys(groups).forEach(function (b) {
      var g = el('section', 'brand-group'); g.appendChild(el('h2', null, 'Sold by ' + b));
      groups[b].forEach(function (t) {
        var l = t[0], i = t[1], p = t[2], row = el('div', 'line');
        var md = el('div', 'line__media'); md.appendChild(el('span', 'ph ph--tone-' + (2 + (i % 2)))); row.appendChild(md);
        var body = el('div', 'line__body');
        body.appendChild(el('p', 'line__title', p.name));
        body.appendChild(el('p', 'muted text-sm', l.size ? 'Size ' + l.size : 'One size'));
        var pr = el('p', 'price-row'); pr.appendChild(el('span', 'price', inr(p.price * l.qty))); pr.appendChild(el('span', 'mrp', inr(p.mrp * l.qty))); body.appendChild(pr);
        var foot = el('div', 'line__foot'), st = el('div', 'stepper'); st.setAttribute('role', 'group'); st.setAttribute('aria-label', 'Quantity for ' + p.name);
        var dec = el('button', null, '−'), inc = el('button', null, '+'), q = el('output', null, l.qty);
        dec.type = inc.type = 'button'; dec.setAttribute('aria-label', 'Decrease quantity'); inc.setAttribute('aria-label', 'Increase quantity');
        q.style.cssText = 'width:3rem;display:flex;align-items:center;justify-content:center;border-inline:1px solid var(--rule);font-variant-numeric:tabular-nums';
        dec.disabled = l.qty <= 1; inc.disabled = l.qty >= MAX_QTY;
        dec.addEventListener('click', function () { change(i, -1, p.name); }); inc.addEventListener('click', function () { change(i, 1, p.name); });
        st.appendChild(dec); st.appendChild(q); st.appendChild(inc); foot.appendChild(st);
        var rm = el('button', 'btn btn--text', 'Remove'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + p.name); rm.addEventListener('click', function () { remove(i, p.name); });
        foot.appendChild(rm); body.appendChild(foot); row.appendChild(body); g.appendChild(row);
      });
      left.appendChild(g);
    });
    var sm = el('div', 'summary'); sm.appendChild(el('h2', null, 'Summary')).style.fontSize = 'var(--fs-xl)';
    var dl = el('dl');
    [['MRP total', inr(mrp)], ['Discount', '−' + inr(mrp - sub)], ['Subtotal', inr(sub)], ['Shipping (sample)', ship ? inr(ship) : 'Free']].forEach(function (r) { dl.appendChild(el('dt', null, r[0])); dl.appendChild(el('dd', null, r[1])); });
    dl.appendChild(el('dt', 'total', 'Total')); dl.appendChild(el('dd', 'total', inr(sub + ship)));
    sm.appendChild(dl);
    var co = el('a', 'btn btn--lg btn--block', 'Checkout'); co.href = '/checkout.html';
    sm.appendChild(co); sm.appendChild(el('p', 'muted text-sm', 'Payment is not live yet. Taxes and final shipping are placeholders.')).style.marginTop = 'var(--s-3)';
    right.appendChild(sm); grid.appendChild(left); grid.appendChild(right); root.appendChild(grid);
    if (live && root._msg) { live.textContent = root._msg; root._msg = ''; }
  }
  function say(m) { root._msg = m; }
  function change(i, d, name) { var lines = load(); if (!lines[i]) return; lines[i].qty = Math.max(1, Math.min(MAX_QTY, lines[i].qty + d)); say(name + ' quantity ' + lines[i].qty); save(lines); render(); }
  function remove(i, name) { var lines = load(); lines.splice(i, 1); say(name + ' removed'); save(lines); render(); }
  if (root) {
    if (!load().length && location.search.indexOf('demo') > -1) { add('s1', 'M', 1); add('s2', 'L', 2); add('s3', 'One size', 1); }
    render();
  } else paint();
})();
