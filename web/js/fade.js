(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const key = 'fade';
  const life = 2000;
  const count = 60;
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

  function veil(kind, dark) {
    const box = document.createElement('div');
    box.className = 'fade fade--' + kind + (dark ? ' fade--night' : '');
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<i class="fade__' + (kind === 'turn' ? 'leaf' : 'veil') + '"></i>';
    return box;
  }

  function home(u) {
    return /^\/(index(\.html)?)?$/.test(u.pathname);
  }

  function leaf(dark) {
    const box = veil('turn', dark);
    if (dark) box.classList.add('is-back');
    return box;
  }

  function tone(v) {
    return v < 0.18 ? 'pale' : v < 0.4 ? 'gold' : v < 0.58 ? 'violet' : v < 0.72 ? 'split' : v < 0.86 ? 'blend' : 'dusk';
  }

  function orbit(box, name, n, reach, rand, size, unit) {
    const ring = document.createElement('i');
    ring.className = 'fade__orbit fade__orbit--' + name;
    for (let i = 0; i < n; i++) {
      const glint = document.createElement('i');
      const a = (i + rand() * 0.7) / n * 6.2832;
      const r = size * reach * (0.82 + rand() * 0.36);
      glint.className = 'fade__glint fade__glint--' + tone(rand());
      set(glint, {
        x: (Math.cos(a) * r).toFixed(1) + 'px',
        y: (Math.sin(a) * r).toFixed(1) + 'px',
        s: ((8 + rand() * 8) * unit).toFixed(1) + 'px',
        t: (0.3 + rand() * 0.35).toFixed(2) + 's',
        p: (-rand()).toFixed(2) + 's'
      });
      ring.append(glint);
    }
    box.append(ring);
  }

  function star(p) {
    const box = veil('star');
    const rand = seeded(p.seed);
    const size = Math.round(Math.sqrt(0.35 * p.w * p.h));
    const unit = Math.min(Math.max(size / 640, 0.55), 1.6);
    const ray = function (kind) {
      return '<i class="fade__ray fade__ray--' + kind + '"></i>';
    };
    box.insertAdjacentHTML('beforeend', '<i class="fade__mist"></i><i class="fade__ring"></i><i class="fade__halo"></i>' +
      '<i class="fade__dust"><i></i><i></i></i><i class="fade__body"></i>' + ray('violet') + ray('violet fade__ray--v') +
      ray('white') + ray('white fade__ray--v') + ray('gold') + ray('gold fade__ray--v') + ray('diag') + ray('diag fade__ray--d2'));
    orbit(box, 'a', 8, 0.3, rand, size, unit);
    orbit(box, 'b', 10, 0.46, rand, size, unit);
    box.insertAdjacentHTML('beforeend', '<i class="fade__core"></i><i class="fade__flare"></i><i class="fade__flare fade__flare--b"></i>');
    set(box, { ox: Math.round(p.x) + 'px', oy: Math.round(p.y) + 'px', size: size + 'px' });
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('i');
      const at = 1.3 * Math.pow((i + rand()) / count, 0.6);
      const g = 1 - Math.pow(1 - at / 2, 2);
      const late = Math.min(Math.max((at - 0.3) / 0.8, 0), 1);
      const a = i * 2.39996 + rand() * 0.6;
      const r0 = size * (0.03 + 0.12 * g) * (0.5 + rand() * 0.7);
      const r1 = size * (0.1 + 0.36 * g) * (0.6 + rand() * 0.5);
      const big = rand() < 0.78 * late;
      spark.className = 'fade__spark fade__spark--' + (big ? tone(rand()) : rand() < 0.35 ? 'ember' : 'mote');
      set(spark, {
        x0: (Math.cos(a) * r0).toFixed(1) + 'px',
        y0: (Math.sin(a) * r0).toFixed(1) + 'px',
        dx: (Math.cos(a) * r1).toFixed(1) + 'px',
        dy: (Math.sin(a) * r1).toFixed(1) + 'px',
        up: (size * (0.02 + 0.14 * g) * (0.4 + rand() * 0.6)).toFixed(1) + 'px',
        s: ((big ? 10 + rand() * 11 : 3 + rand() * (2.5 + 3 * late)) * unit).toFixed(1) + 'px',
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

  function cover(box) {
    if (getComputedStyle(root).overflowY !== 'hidden') root.classList.add('is-fading');
    root.append(box);
  }

  function open(box, wait) {
    if (!box.isConnected || box.classList.contains('is-open')) return;
    const leaf = box.querySelector('.fade__leaf');
    const end = function () {
      if (!box.isConnected) return;
      box.remove();
      root.classList.remove('is-fading');
    };
    box.classList.add('is-open');
    root.classList.remove('is-dark');
    if (!leaf) return setTimeout(end, Math.max(wait, (box.until || 0) - now() + 100));
    leaf.addEventListener('animationend', function (event) {
      if (event.animationName === 'turn-out') end();
    });
    setTimeout(end, wait + 1000);
  }

  function whenReady(done, from, soon, late, busy) {
    let shown = false;
    const show = function () {
      if (shown) return;
      shown = true;
      done();
    };
    const settle = function () {
      let last = 0;
      let steady = 0;
      const tick = function (t) {
        if (shown) return;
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

  function leave(url, link) {
    const lit = link.getAttribute('data-fade') === 'star';
    const dark = home(url);
    const p = { at: now() };
    const hint = document.createElement('link');
    let box = null;
    let left = false;
    const go = function () {
      if (left) return;
      left = true;
      if (dark) root.classList.add('is-dark');
      location.href = url.href;
    };
    if (lit) {
      const spot = link.querySelector('[data-fade-spot]');
      const r = spot ? spot.getBoundingClientRect() : null;
      p.star = 1;
      p.w = innerWidth;
      p.h = innerHeight;
      p.seed = 1 + Math.floor(Math.random() * 2147483645);
      p.x = r ? r.left + r.width / 2 : innerWidth / 2;
      p.y = r ? r.top + r.height / 2 : innerHeight / 2;
      box = star(p);
      box.classList.add('is-lit');
    } else if (dark) {
      p.dusk = 1;
      box = veil('dusk');
    } else {
      box = leaf(false);
      box.firstChild.addEventListener('animationend', go);
    }
    busy = true;
    try {
      sessionStorage.setItem(key, JSON.stringify(p));
    } catch (e) {}
    box.classList.add('is-out');
    if (innerWidth > root.clientWidth) root.classList.add('is-fading');
    root.append(box);
    hint.rel = 'prefetch';
    hint.href = url.href;
    document.head.append(hint);
    setTimeout(go, lit ? 560 : 600);
    guard = setTimeout(function () {
      busy = false;
      try {
        sessionStorage.removeItem(key);
      } catch (e) {}
      open(box, 950);
    }, 5000);
  }

  function warming() {
    return root.classList.contains('is-warming');
  }

  function turn() {
    const box = leaf(home(location));
    cover(box);
    whenReady(function () {
      open(box, 600);
    }, now(), 0, 1500, warming);
  }

  function dusk() {
    const box = veil('dusk');
    cover(box);
    whenReady(function () {
      open(box, 900);
    }, now(), 0, 1500, warming);
  }

  function arrive() {
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    let p = null;
    try {
      p = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch (e) {}
    if (nav && (nav.type === 'reload' || nav.type === 'back_forward')) return dawn();
    if (!p || !(now() - p.at < 4000)) return dawn();
    if (calm.matches) return;
    if (!p.star) return p.dusk ? dusk() : turn();
    const box = star(p);
    const runs = function () {
      return box.getAnimations ? box.getAnimations({ subtree: true }).filter(function (run) {
        return !run.effect || run.effect.target !== box.firstChild;
      }) : [];
    };
    box.classList.add('is-lit');
    cover(box);
    runs().forEach(function (run) {
      run.currentTime = now() - p.at;
    });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        const run = runs()[0];
        const lag = run && run.currentTime !== null ? Math.min(Math.max(now() - p.at - run.currentTime, 0), 1500) : 0;
        box.until = p.at + lag + life;
        whenReady(function () {
          open(box, 950);
        }, p.at + lag, 1050, 2000);
      });
    });
  }

  function dawn() {
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (calm.matches || document.visibilityState === 'hidden' || (nav && nav.type === 'back_forward')) return;
    const box = veil('dawn', home(location));
    cover(box);
    requestAnimationFrame(function () {
      whenReady(function () {
        open(box, 1000);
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
    leave(url, link);
  });

  addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    busy = false;
    clearTimeout(guard);
    try {
      sessionStorage.removeItem(key);
    } catch (e) {}
    document.querySelectorAll('.fade').forEach(function (box) {
      open(box, 950);
    });
  });

  arrive();
})();
