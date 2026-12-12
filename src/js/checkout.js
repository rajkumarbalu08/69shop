/* 69Shop checkout UI (static preview). Reads the bag from cart.js (window.Shop69Cart). No network calls, nothing stored, no payment. */
(function () {
  var C = window.Shop69Cart;
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  var del = document.getElementById('co-delivery'), sum = document.getElementById('co-summary');
  /* BUG-016: guard the form before any early return, so it never does a native submit (typed data must not reach the URL) */
  var form0 = document.getElementById('co-form');
  if (form0) form0.addEventListener('submit', function (e) { e.preventDefault(); });
  if (!C || !del || !sum) return;

  var lines = C.lines(), cat = C.catalog, inr = C.inr;
  del.textContent = ''; sum.textContent = '';
  if (!lines.length) {
    var em = el('div', 'co-empty');
    em.appendChild(el('p', null, 'Your bag is empty, so there is nothing to check out.'));
    var a = el('a', 'btn btn--secondary', 'Go to bag'); a.href = '/cart.html'; em.appendChild(a);
    del.appendChild(em);
    sum.appendChild(el('p', 'muted', 'No items.'));
    if (form0) form0.addEventListener('submit', function () { var m = document.getElementById('co-form-msg'); if (m) m.textContent = 'Your bag is empty. Add something to the bag before entering an address.'; });
    return;
  }

  /* delivery: one parcel per brand */
  var groups = {};
  lines.forEach(function (l) { var p = cat[l.id]; (groups[p.brand] = groups[p.brand] || []).push([l, p]); });
  var n = 0;
  Object.keys(groups).forEach(function (b) {
    n++;
    var g = el('section', 'brand-group');
    var h = el('h3', null, 'Parcel ' + n + ' of ' + Object.keys(groups).length + ': sold by ' + b); g.appendChild(h);
    var ul = el('ul', 'co-items');
    groups[b].forEach(function (t) {
      var l = t[0], p = t[1], li = el('li', 'co-item');
      var md = el('div', 'co-item__media'); md.appendChild(el('span', 'ph ph--tone-' + (2 + (n % 2)))); li.appendChild(md);
      var body = el('div', 'co-item__body');
      body.appendChild(el('p', 'line__title', p.name));
      body.appendChild(el('p', 'muted text-sm', (l.size ? 'Size ' + l.size : 'One size') + ', qty ' + l.qty));
      li.appendChild(body);
      li.appendChild(el('p', 'price', inr(p.price * l.qty)));
      ul.appendChild(li);
    });
    g.appendChild(ul); del.appendChild(g);
  });

  /* order summary: same totals rule as the bag */
  var t = C.totals(lines), dl = el('dl');
  [['Items (' + C.count() + ')', inr(t.mrp)], ['Discount', '−' + inr(t.mrp - t.sub)], ['Subtotal', inr(t.sub)], ['Shipping (sample)', t.ship ? inr(t.ship) : 'Free']]
    .forEach(function (r) { dl.appendChild(el('dt', null, r[0])); dl.appendChild(el('dd', null, r[1])); });
  dl.appendChild(el('dt', 'total', 'Total')); dl.appendChild(el('dd', 'total', inr(t.total)));
  sum.appendChild(dl);

  /* address form: client-side checks only, nothing saved or sent */
  var form = document.getElementById('co-form'), msg = document.getElementById('co-form-msg');
  if (!form) return;
  var rules = {
    name: function (v) { return v.trim().length > 1; },
    phone: function (v) { return /^[6-9]\d{9}$/.test(v.trim()); },
    line1: function (v) { return v.trim().length > 2; },
    pin: function (v) { return /^[1-9]\d{5}$/.test(v.trim()); },
    city: function (v) { return v.trim().length > 1; },
    state: function (v) { return !!v; }
  };
  function check(f) { var ok = rules[f.name](f.value); if (ok) f.removeAttribute('aria-invalid'); else f.setAttribute('aria-invalid', 'true'); return ok; }
  /* errors clear while typing (input/change), so the layout never shifts on blur under a pending click */
  Object.keys(rules).forEach(function (k) {
    var f = form.elements[k];
    function recheck() { if (f.hasAttribute('aria-invalid')) check(f); }
    f.addEventListener('input', recheck); f.addEventListener('change', recheck);
    f.addEventListener('blur', function () { if (f.value && !f.hasAttribute('aria-invalid')) check(f); });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = null;
    Object.keys(rules).forEach(function (k) { var f = form.elements[k]; if (!check(f) && !first) first = f; });
    if (first) { msg.textContent = 'Please fix the highlighted fields.'; first.focus(); return; }
    var f = form.elements;
    msg.textContent = 'Address ready for ' + f.name.value.trim() + ', ' + f.city.value.trim() + ' ' + f.pin.value.trim() + '. Payment is not live yet, so nothing more happens.';
  });
})();
