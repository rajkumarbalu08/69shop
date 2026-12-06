/* 69Shop mobile menu. No deps. Menu is fully visible without JS; this only enhances it. */
(function () {
  var btn = document.querySelector('.nav-toggle');
  var menu = document.getElementById('site-menu');
  if (!btn || !menu) return;
  var root = document.documentElement;
  root.classList.add('js');
  function set(open, refocus) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menu.classList.toggle('is-open', open);
    if (!open && refocus) btn.focus();
  }
  set(false);
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') set(false, true);
  });
  document.addEventListener('click', function (e) {
    if (btn.getAttribute('aria-expanded') === 'true' && !menu.contains(e.target) && !btn.contains(e.target)) set(false);
  });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  var mq = window.matchMedia('(min-width: 64em)');
  (mq.addEventListener ? mq.addEventListener('change', function () { set(false); }) : null);
})();
