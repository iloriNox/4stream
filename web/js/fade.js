(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const key = 'fade';
  let busy = false;
  let guard = 0;

  function now() {
    return performance.timeOrigin + performance.now();
  }

  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }

  function set(el, vars) {
    for (const k in vars) el.style.setProperty('--' + k, vars[k]);
  }

  function veil(p) {
    const box = document.createElement('div');
    const rand = seeded(p.seed);
    const span = Math.max(p.w, p.h);
    const unit = Math.min(Math.max(Math.min(p.w, p.h) / 900, 0.7), 1.3);
    const n = 72;
    let end = 1800;
    box.className = 'fade';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<i class="fade__veil"></i><i class="fade__bloom"></i>';
    set(box, { ox: p.x + 'px', oy: p.y + 'px', r: Math.round(Math.min(p.w, p.h) * 0.5) + 'px' });
    for (let i = 0; i < n; i++) {
      const spark = document.createElement('i');
      const big = i % 5 < 3;
      const tone = rand();
      const a = (i + rand() * 0.9) / n * Math.PI * 2;
      const r = span * (0.08 + 0.44 * Math.pow(rand(), 0.75));
      const d = 1.5 + rand() * 0.8;
      const w = i % 3 ? rand() * 0.12 : 0.18 + rand() * 0.42;
      let x = Math.cos(a) * r;
      let y = Math.sin(a) * r;
      if (p.x + x < 0 || p.x + x > p.w) x = -x;
      if (p.y + y < 0 || p.y + y > p.h) y = -y;
      const k = Math.min(1, 0.96 * (x ? (x > 0 ? p.w - p.x : -p.x) / x : 1), 0.96 * (y ? (y > 0 ? p.h - p.y : -p.y) / y : 1));
      end = Math.max(end, (d + w) * 1000);
      spark.className = 'fade__spark' + (tone < 0.27 ? ' fade__spark--violet' : big && tone < 0.67 ? ' fade__spark--split' : '');
      set(spark, {
        x: (x * k).toFixed(1) + 'px',
        y: (y * k).toFixed(1) + 'px',
        s: ((big ? 12 + rand() * 18 : 4 + rand() * 4) * unit).toFixed(1) + 'px',
        d: d.toFixed(2) + 's',
        w: w.toFixed(2) + 's',
        t: (0.6 + rand() * 0.7).toFixed(2) + 's',
        p: (-rand() * 1.3).toFixed(2) + 's',
        a: ((rand() - 0.5) * 140).toFixed(0) + 'deg',
        q: Math.floor(rand() * 4) * 90 + 'deg'
      });
      box.append(spark);
    }
    box.until = now() + end;
    return box;
  }

  function open(box) {
    if (!box.isConnected || box.classList.contains('is-open')) return;
    box.classList.add('is-open');
    setTimeout(function () {
      box.remove();
      root.classList.remove('is-fading');
    }, Math.max(900, box.until - now() + 400));
  }

  function page(u) {
    return u.pathname.replace(/(index)?(\.html)?$/, '').replace(/\/$/, '') + u.search;
  }

  function leave(url, x, y) {
    const p = { x: Math.round(Math.min(Math.max(x, 0), innerWidth)), y: Math.round(Math.min(Math.max(y, 0), innerHeight)), w: innerWidth, h: innerHeight, seed: 1 + Math.floor(Math.random() * 2147483645), at: now() };
    const box = veil(p);
    const hint = document.createElement('link');
    busy = true;
    try {
      sessionStorage.setItem(key, JSON.stringify(p));
    } catch (e) {}
    box.classList.add('is-out');
    if (innerWidth > root.clientWidth) root.classList.add('is-fading');
    root.append(box);
    hint.rel = 'prefetch';
    hint.href = url;
    document.head.append(hint);
    setTimeout(function () {
      location.href = url;
    }, 560);
    guard = setTimeout(function () {
      busy = false;
      try {
        sessionStorage.removeItem(key);
      } catch (e) {}
      open(box);
    }, 5000);
  }

  function arrive() {
    let p = null;
    try {
      p = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch (e) {}
    if (!p || calm.matches || !(now() - p.at < 4000)) return;
    const box = veil(p);
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    const late = Math.max(0, performance.timeOrigin + (nav ? nav.responseStart : 0) - p.at);
    const show = function () {
      open(box);
    };
    box.until -= late;
    if (getComputedStyle(root).overflowY !== 'hidden') root.classList.add('is-fading');
    root.append(box);
    if (box.getAnimations) {
      box.getAnimations({ subtree: true }).forEach(function (run) {
        run.currentTime = late;
      });
    }
    setTimeout(show, Math.max(0, p.at + 2000 - now()));
    const settle = function () {
      let last = 0;
      let steady = 0;
      const tick = function (t) {
        steady = last && t - last < 24 ? steady + 1 : 0;
        last = t;
        if (steady < 6) return requestAnimationFrame(tick);
        setTimeout(show, Math.max(0, p.at + 950 - now()));
      };
      requestAnimationFrame(tick);
    };
    const start = function () {
      if (document.fonts) document.fonts.ready.then(settle);
      else settle();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  addEventListener('click', function (event) {
    const link = event.target.closest ? event.target.closest('a[href]') : null;
    if (!link || typeof link.href !== 'string' || event.defaultPrevented || calm.matches) return;
    if (busy) return event.preventDefault();
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== '_self' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/(\.html|\/[^./]*)$/.test(url.pathname) || page(url) === page(location)) return;
    const box = link.getBoundingClientRect();
    event.preventDefault();
    leave(url.href, event.detail ? event.clientX : box.left + box.width / 2, event.detail ? event.clientY : box.top + box.height / 2);
  });

  addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    busy = false;
    clearTimeout(guard);
    document.querySelectorAll('.fade').forEach(open);
  });

  arrive();
})();
