/* 69Shop scroll reveal. No deps, ~0.6 KB. Content is visible without JS and under reduced motion.
   Marks [data-reveal] elements .is-in once when they enter the viewport; CSS does the animation. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var els = document.querySelectorAll('[data-reveal]');
  if (!els.length) return;
  var vh = window.innerHeight;
  // anything already on screen at load shows immediately (no flash on the hero / LCP)
  for (var i = 0; i < els.length; i++) {
    if (els[i].getBoundingClientRect().top < vh) els[i].classList.add('is-in');
  }
  document.documentElement.classList.add('reveal-on');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  for (var j = 0; j < els.length; j++) if (!els[j].classList.contains('is-in')) io.observe(els[j]);
})();
