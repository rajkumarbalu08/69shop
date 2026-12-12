/* 69Shop header behaviour (Diana). No deps. All links live in the HTML (partials/header.html); this only toggles,
   traps focus, counts the bag and renders account state. Pairs with src/css/header.css. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var hdr = doc.getElementById('site-header');
  root.classList.add('js');
  var DESKTOP = window.matchMedia('(min-width: 56.25em)');
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  /* ---------- bag count: localStorage 'shop69.cart.v1' = [{id,size,qty}] ---------- */
  function bagCount() {
    try {
      var v = JSON.parse(localStorage.getItem('shop69.cart.v1') || '[]');
      return Array.isArray(v) ? v.reduce(function (a, l) { return a + (l && Number.isInteger(l.qty) && l.qty > 0 ? Math.min(10, l.qty) : 0); }, 0) : 0;   /* whole numbers 1..10, same cap as cart.js */
    } catch (e) { return 0; }
  }
  function paintBag() { var n = bagCount(); $$('[data-bag-count]').forEach(function (el) { el.textContent = n > 99 ? '99+' : n; el.setAttribute('data-n', n); }); }
  paintBag();
  window.addEventListener('storage', function (e) { if (!e.key || e.key === 'shop69.cart.v1') paintBag(); });
  window.addEventListener('pageshow', paintBag);
  window.addEventListener('shop69:cart-change', paintBag);   /* optional: cart.js may dispatch this */
  doc.addEventListener('click', function () { setTimeout(paintBag, 60); });   /* same-tab add-to-bag (storage event does not fire in the writing tab) */

  /* mark current page */
  $$('.hdr a[href]').forEach(function (a) {
    var h = a.getAttribute('href');
    if (h && h.charAt(0) === '/' && h !== '/' && h.split('#')[0] === location.pathname && a.closest('.hdr__links, .hdr__acct')) a.setAttribute('aria-current', 'page');
  });

  if (hdr) {
    var mega = $('#hdr-mega'), catBtn = $('.hdr__cats', hdr);
    var drawer = $('#hdr-drawer'), scrim = $('.hdr__scrim', hdr), menuBtn = $('.hdr__menubtn', hdr), closeBtn = $('.drawer__close', hdr);
    var sBtn = $('.hdr__searchtoggle', hdr), sInput = $('#hdr-q');
    var lastFocus = null;

    /* ---------- Categories disclosure ---------- */
    function megaSet(open, refocus) {
      if (!mega || !catBtn) return;
      catBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      mega.hidden = !open;
      if (!open && refocus) catBtn.focus();
    }
    if (catBtn && mega) {
      catBtn.addEventListener('click', function () { megaSet(catBtn.getAttribute('aria-expanded') !== 'true'); });
      mega.addEventListener('focusout', function (e) { if (e.relatedTarget && !mega.contains(e.relatedTarget) && e.relatedTarget !== catBtn) megaSet(false); });
      mega.addEventListener('click', function (e) { if (e.target.closest('a')) megaSet(false); });
    }

    /* ---------- mobile search row ---------- */
    function searchSet(open, refocus) {
      if (!sBtn) return;
      hdr.classList.toggle('is-search', open);
      sBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && sInput) sInput.focus();
      if (!open && refocus) sBtn.focus();
    }
    if (sBtn) sBtn.addEventListener('click', function () { searchSet(sBtn.getAttribute('aria-expanded') !== 'true'); });

    /* ---------- drawer ---------- */
    function isOpen() { return drawer && !drawer.hidden; }
    function drawerSet(open) {
      if (!drawer) return;
      if (open) {
        lastFocus = menuBtn;
        var sbw = window.innerWidth - root.clientWidth;      /* compensate scrollbar so nothing shifts */
        root.style.setProperty('--hdr-sbw', Math.max(0, sbw) + 'px');
        root.classList.add('hdr-lock');
        drawer.hidden = false; scrim.hidden = false;
        menuBtn.setAttribute('aria-expanded', 'true');
        (closeBtn || drawer).focus();
      } else {
        drawer.hidden = true; scrim.hidden = true;
        root.classList.remove('hdr-lock'); root.style.removeProperty('--hdr-sbw');
        menuBtn.setAttribute('aria-expanded', 'false');
        if (lastFocus && !DESKTOP.matches) lastFocus.focus();
      }
    }
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', function () { drawerSet(!isOpen()); });
      if (closeBtn) closeBtn.addEventListener('click', function () { drawerSet(false); });
      scrim.addEventListener('click', function () { drawerSet(false); });
      drawer.addEventListener('click', function (e) { if (e.target.closest('a')) drawerSet(false); });
    }

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (isOpen()) { e.preventDefault(); drawerSet(false); return; }
        var am = $('.hdr__acctbtn[aria-expanded="true"]', hdr);
        if (am) { acctSet(am, false, true); return; }
        if (catBtn && catBtn.getAttribute('aria-expanded') === 'true') { megaSet(false, true); return; }
        if (sBtn && hdr.classList.contains('is-search') && !DESKTOP.matches) { searchSet(false, true); }
      } else if (e.key === 'Tab' && isOpen()) {            /* focus trap */
        var f = $$(FOCUSABLE, drawer).filter(function (n) { return n.offsetParent !== null; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (!drawer.contains(doc.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    doc.addEventListener('focusin', function (e) { if (isOpen() && !drawer.contains(e.target)) (closeBtn || drawer).focus(); });
    doc.addEventListener('click', function (e) {
      if (catBtn && !hdr.contains(e.target)) megaSet(false);
      else if (catBtn && mega && !mega.contains(e.target) && !catBtn.contains(e.target)) megaSet(false);
      var am = $('.hdr__acctbtn[aria-expanded="true"]', hdr);
      if (am && !am.parentNode.contains(e.target)) acctSet(am, false);
    });
    var onMq = function () { if (DESKTOP.matches) { if (isOpen()) drawerSet(false); searchSet(false); } else megaSet(false); };
    if (DESKTOP.addEventListener) DESKTOP.addEventListener('change', onMq); else DESKTOP.addListener(onMq);

    /* ---------- account ---------- */
    var acctSeq = 0;
    function acctSet(btn, open, refocus) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      var m = doc.getElementById(btn.getAttribute('aria-controls')); if (m) m.hidden = !open;
      if (!open && refocus) btn.focus();
    }
    function items(auth) {
      var out = [{ t: 'Orders', h: '/account/orders' }, { t: 'Profile', h: '/account/profile' }];
      if (auth.role === 'brand') out.push({ t: 'Brand dashboard', h: '/brand/' });
      if (auth.role === 'admin') out.push({ t: 'Admin', h: '/admin/' });
      out.push({ t: 'Sign out', signout: true });
      return out;
    }
    function signOut() {
      if (typeof window.SHOP_AUTH_SIGNOUT === 'function') { window.SHOP_AUTH_SIGNOUT(); return; }
      try { doc.dispatchEvent(new CustomEvent('shop69:signout')); } catch (e) {}
    }
    function mk(tag, cls, txt) { var n = doc.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
    function entry(it, wrap) {
      var li = mk('li'), n;
      if (it.signout) { n = mk('button', null, it.t); n.type = 'button'; n.addEventListener('click', signOut); }
      else { n = mk('a', null, it.t); n.href = it.h; }
      li.appendChild(n); wrap.appendChild(li);
    }
    function renderAccount() {
      var auth = window.SHOP_AUTH;
      /* QA ONLY: ?demo=in|brand|admin previews the signed-in states. Not an auth mechanism; real state comes from window.SHOP_AUTH. */
      var d = /[?&]demo=(in|brand|admin)(?:&|$)/.exec(location.search);
      if (d) auth = { state: 'in', role: d[1] === 'in' ? 'shopper' : d[1], name: 'Demo Shopper' };
      var box = $('[data-account]', hdr), dr = $('[data-account-drawer]', hdr);
      /* Signed out (or no auth yet): restore the plain Sign in links, so a later sign-out reverts the header. */
      if (!auth || auth.state !== 'in') {
        if (box) { box.textContent = ''; var a = mk('a', 'hdr__link', 'Sign in'); a.href = '/account/sign-in/'; box.appendChild(a); }
        if (dr) { dr.textContent = ''; entry({ t: 'Sign in', h: '/account/sign-in/' }, dr); }
        return;
      }
      /* BUG-009 note: Orders, Profile, Brand dashboard and Admin pages do not exist yet. These links only render for
         state 'in', which today only happens in the ?demo= QA preview, until real sign-in (auth.js) exists. */
      var list = items(auth);
      if (box) {
        box.textContent = '';
        var id = 'hdr-acct-menu' + (++acctSeq);
        var b = mk('button', 'hdr__link hdr__acctbtn', 'Account'); b.type = 'button';
        b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id);
        if (auth.name) b.setAttribute('title', String(auth.name));
        var ul = mk('ul', 'hdr__acctmenu'); ul.id = id; ul.hidden = true; ul.setAttribute('role', 'list');
        list.forEach(function (it) { entry(it, ul); });
        b.addEventListener('click', function () { acctSet(b, b.getAttribute('aria-expanded') !== 'true'); });
        box.addEventListener('focusout', function (e) { if (e.relatedTarget && !box.contains(e.relatedTarget)) acctSet(b, false); });
        box.appendChild(b); box.appendChild(ul);
      }
      if (dr) { dr.textContent = ''; list.forEach(function (it) { entry(it, dr); }); }
    }
    renderAccount();
    doc.addEventListener('shop69:auth', renderAccount);
    window.addEventListener('shop-auth', renderAccount);   /* auth.js dispatches this on window whenever SHOP_AUTH changes */   /* auth.js may dispatch after SHOP_AUTH is set */
  }

  /* ---------- sign-in gate: controls stay disabled until auth.js sets window.SHOP_AUTH_LIVE = true ---------- */
  function gate() {
    if (window.SHOP_AUTH_LIVE !== true) return;
    $$('[data-auth-gate]').forEach(function (n) { n.disabled = false; n.removeAttribute('aria-disabled'); });
    $$('[data-auth-note]').forEach(function (n) { n.hidden = true; });
  }
  gate();
  window.addEventListener('load', gate);
  doc.addEventListener('shop69:auth', gate);
  window.addEventListener('shop-auth', gate);
})();
