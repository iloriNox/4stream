(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const key = 'fade';
  const life = 2000;
  const count = 46;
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

  function star(p) {
    const box = document.createElement('div');
    const rand = seeded(p.seed);
    const size = Math.round(Math.sqrt(0.35 * p.w * p.h));
    const unit = Math.min(Math.max(size / 640, 0.55), 1.6);
    const ray = function (kind) {
      return '<i class="fade__ray fade__ray--' + kind + '"></i>';
    };
    box.className = 'fade';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<i class="fade__veil"></i><i class="fade__mist"></i><i class="fade__halo"></i><i class="fade__body"></i>' +
      ray('violet') + ray('violet fade__ray--v') + ray('white') + ray('white fade__ray--v') + ray('gold') +
      ray('gold fade__ray--v') + ray('diag') + ray('diag fade__ray--d2') + '<i class="fade__core"></i>';
    set(box, { ox: Math.round(p.w / 2) + 'px', oy: Math.round(p.h / 2) + 'px', size: size + 'px' });
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('i');
      const at = 1.3 * Math.pow((i + rand()) / count, 0.6);
      const g = 1 - Math.pow(1 - at / 2, 2);
      const late = Math.min(Math.max((at - 0.3) / 0.8, 0), 1);
      const a = i * 2.39996 + rand() * 0.6;
      const r0 = size * (0.03 + 0.12 * g) * (0.5 + rand() * 0.7);
      const r1 = size * (0.08 + 0.3 * g) * (0.6 + rand() * 0.5);
      const big = rand() < 0.75 * late;
      const tone = rand();
      spark.className = 'fade__spark' + (!big ? ' fade__spark--mote' : tone < 0.25 ? ' fade__spark--violet' : tone < 0.55 ? ' fade__spark--split' : '');
      set(spark, {
        x0: (Math.cos(a) * r0).toFixed(1) + 'px',
        y0: (Math.sin(a) * r0).toFixed(1) + 'px',
        dx: (Math.cos(a) * r1).toFixed(1) + 'px',
        dy: (Math.sin(a) * r1).toFixed(1) + 'px',
        up: (size * (0.02 + 0.14 * g) * (0.4 + rand() * 0.6)).toFixed(1) + 'px',
        s: ((big ? 9 + rand() * 10 : 3 + rand() * (2.5 + 3 * late)) * unit).toFixed(1) + 'px',
        d: Math.min(0.8 + rand() * 0.45, 1.95 - at).toFixed(2) + 's',
        w: at.toFixed(2) + 's',
        t: ((0.7 - 0.5 * late) * (0.8 + rand() * 0.4)).toFixed(2) + 's',
        p: (-rand() * 1.3).toFixed(2) + 's',
        a: ((rand() - 0.5) * 120).toFixed(0) + 'deg',
        q: Math.floor(rand() * 4) * 90 + 'deg'
      });
      box.append(spark);
    }
    box.until = p.at + life;
    return box;
  }

  function open(box) {
    if (!box.isConnected || box.classList.contains('is-open')) return;
    box.classList.add('is-open');
    setTimeout(function () {
      box.remove();
      root.classList.remove('is-fading');
    }, Math.max(950, box.until - now() + 100));
  }

  function whenReady(show, from, soon, late, busy) {
    const settle = function () {
      let last = 0;
      let steady = 0;
      const tick = function (t) {
        steady = last && t - last < 24 && !(busy && busy()) ? steady + 1 : 0;
        last = t;
        if (steady < 6) return requestAnimationFrame(tick);
        setTimeout(show, Math.max(0, from + soon - now()));
      };
      requestAnimationFrame(tick);
    };
    const start = function () {
      if (document.fonts) document.fonts.ready.then(settle);
      else settle();
    };
    setTimeout(show, Math.max(0, from + late - now()));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  function page(u) {
    return u.pathname.replace(/(index)?(\.html)?$/, '').replace(/\/$/, '') + u.search;
  }

  function leave(url) {
    const p = { w: innerWidth, h: innerHeight, seed: 1 + Math.floor(Math.random() * 2147483645), at: now() };
    const box = star(p);
    const hint = document.createElement('link');
    busy = true;
    try {
      sessionStorage.setItem(key, JSON.stringify(p));
    } catch (e) {}
    box.classList.add('is-out', 'is-lit');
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

  function warming() {
    return root.classList.contains('is-warming');
  }

  function arrive() {
    let p = null;
    try {
      p = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch (e) {}
    if (!p || !(now() - p.at < 4000)) return dawn();
    if (calm.matches) return;
    const box = star(p);
    const runs = function () {
      return box.getAnimations ? box.getAnimations({ subtree: true }).filter(function (run) {
        return !run.effect || run.effect.target !== box.firstChild;
      }) : [];
    };
    box.classList.add('is-lit');
    if (getComputedStyle(root).overflowY !== 'hidden') root.classList.add('is-fading');
    root.append(box);
    runs().forEach(function (run) {
      run.currentTime = now() - p.at;
    });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        const run = runs()[0];
        const lag = run && run.currentTime !== null ? Math.min(Math.max(now() - p.at - run.currentTime, 0), 1500) : 0;
        box.until = p.at + lag + life;
        whenReady(function () {
          open(box);
        }, p.at + lag, 1050, 2000);
      });
    });
  }

  function dawn() {
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (calm.matches || document.visibilityState === 'hidden' || (nav && nav.type === 'back_forward')) return;
    const box = star({ w: innerWidth, h: innerHeight, seed: 1 + Math.floor(Math.random() * 2147483645), at: now() });
    box.classList.add('fade--dawn');
    box.until = now() + 6000;
    if (getComputedStyle(root).overflowY !== 'hidden') root.classList.add('is-fading');
    root.append(box);
    requestAnimationFrame(function () {
      whenReady(function () {
        if (box.classList.contains('is-lit')) return;
        box.classList.add('is-lit');
        box.until = now() + life;
        setTimeout(function () {
          open(box);
        }, 1050);
      }, now(), 0, 2600, warming);
    });
  }

  addEventListener('click', function (event) {
    const link = event.target.closest ? event.target.closest('a[href]') : null;
    if (!link || typeof link.href !== 'string' || event.defaultPrevented || calm.matches) return;
    if (busy) return event.preventDefault();
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== '_self' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/(\.html|\/[^./]*)$/.test(url.pathname) || page(url) === page(location)) return;
    event.preventDefault();
    leave(url.href);
  });

  addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    busy = false;
    clearTimeout(guard);
    document.querySelectorAll('.fade').forEach(open);
  });

  arrive();
})();
