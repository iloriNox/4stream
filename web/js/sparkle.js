(function () {
  const pick = '.btn, .chip:not(.menu .chip), .icon-btn, .nav a';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const scatter = function (el) {
    const w = el.offsetWidth + 24;
    const h = el.offsetHeight + 24;
    const edges = [0, 1, 2, 3].sort(function () {
      return Math.random() - 0.5;
    });
    edges.forEach(function (edge, i) {
      const size = 6 + Math.random() * 8;
      const along = 0.1 + Math.random() * 0.8;
      const out = Math.random() * 9;
      let x = edge % 2 ? (edge === 1 ? w - out : out) : along * w;
      let y = edge % 2 ? along * h : (edge === 2 ? h - out : out);
      x = Math.min(Math.max(x - size / 2, 0), w - size);
      y = Math.min(Math.max(y - size / 2, 0), h - size);
      el.style.setProperty('--k' + i + 'x', x.toFixed(1) + 'px');
      el.style.setProperty('--k' + i + 'y', y.toFixed(1) + 'px');
      el.style.setProperty('--k' + i + 's', size.toFixed(1) + 'px');
    });
    el.classList.remove('is-twinkle');
    void el.offsetWidth;
    el.classList.add('is-twinkle');
  };
  document.addEventListener('pointerover', function (event) {
    const el = event.target.closest ? event.target.closest(pick) : null;
    if (!el || el.disabled || calm.matches || (event.relatedTarget && el.contains(event.relatedTarget))) return;
    scatter(el);
  });
  document.addEventListener('focusin', function (event) {
    const el = event.target.closest ? event.target.closest(pick) : null;
    if (el && !el.disabled && !calm.matches && el.matches(':focus-visible')) scatter(el);
  });
})();
