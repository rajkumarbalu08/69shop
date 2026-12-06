/* 69Shop landing: quick-add (sample) + one-time reveal for the Atelier brand strip. No libraries. */
(function () {
  var C = window.Shop69Cart;
  document.querySelectorAll('[data-quick-add]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (C) C.add(b.getAttribute('data-quick-add'), 'M', 1);
      var live = document.getElementById('live'); if (live) live.textContent = 'Sample item added to bag. Bag has ' + (C ? C.count() : 0) + ' items.';
    });
  });
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) return;
  items.forEach(function (n) { n.style.opacity = 0; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.style.opacity = ''; e.target.classList.add('reveal'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px' });
  items.forEach(function (n) { io.observe(n); });
})();
