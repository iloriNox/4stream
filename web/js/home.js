(function () {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const gust = 3;
  const glow = 8;
  const lake = document.querySelector('.lake');
  const pool = lake.querySelector('.water');
  const pond = !calm.matches && pool.transferControlToOffscreen && self.WebGL2RenderingContext ? new Worker('js/water.js') : null;

  if (pond) {
    const view = pool.transferControlToOffscreen();
    pond.postMessage({ canvas: view }, [view]);
    pond.onmessage = function () {
      lake.classList.add('is-live');
    };
    new ResizeObserver(function () {
      const box = pool.getBoundingClientRect();
      const band = lake.getBoundingClientRect();
      pond.postMessage({ w: box.width, h: box.height, x: box.left - band.left, full: band.width, dpr: Math.min(devicePixelRatio || 1, 2) });
    }).observe(pool);
  }

  function seeded(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function make(box, names, vars) {
    const el = document.createElement('i');
    el.className = names;
    for (const key in vars) el.style.setProperty('--' + key, vars[key]);
    box.appendChild(el);
    return el;
  }

  function rows(text) {
    return text.split(';').map(function (row) {
      return row.split(',').map(Number);
    });
  }

  function cut(sheet, w, h, x, y) {
    return {
      bw: (sheet[0] / w * 100).toFixed(2) + '%',
      bh: (sheet[1] / h * 100).toFixed(2) + '%',
      bx: (x / (sheet[0] - w) * 100).toFixed(3) + '%',
      by: (y / (sheet[1] - h) * 100).toFixed(3) + '%'
    };
  }

  function place(v) {
    return {
      x: (v[0] / 8.4).toFixed(3) + '%',
      y: (v[1] / 10).toFixed(2) + '%',
      w: (v[2] / 8.4).toFixed(3) + '%',
      h: (v[3] / 10).toFixed(2) + '%'
    };
  }

  function scatter(box, count, rand, tone, pace, more) {
    const lanes = {};
    for (let i = 0; i < count; i++) {
      const dust = i % 3 === 2;
      const big = !dust && i % 7 === 0;
      const reach = more ? 0.6 + rand() * 0.48 : 0.57 + Math.pow(rand(), 1.4) * 0.56;
      const lane = Math.min(Math.floor((reach - 0.57) / 0.095), 5);
      const key = lane * 2 + (i % 2);
      const pale = tone === 'pale' || (tone === 'mix' && i % 2 === 0);
      const size = dust ? 0.42 + rand() * 0.32 : big ? 2.7 + rand() * 1 : 1.05 + Math.pow(rand(), 2) * 1.45;
      const angle = rand() * Math.PI * 2;
      if (!lanes[key]) {
        lanes[key] = document.createElement('span');
        lanes[key].className = 'orbit' + (lane % 2 ? ' orbit--back' : '');
        lanes[key].style.setProperty('--ot', (pace * Math.pow((0.62 + lane * 0.095) / 0.6, 1.2) * (i % 2 ? 1.24 : 0.84) * (more ? 0.55 : 1)).toFixed(1) + 's');
        box.appendChild(lanes[key]);
      }
      make(lanes[key], 'spark' + (dust ? ' spark--dust' : '') + (pale ? ' spark--pale' : ''), {
        px: (50 + Math.cos(angle) * reach * 100).toFixed(1) + '%',
        py: (50 + Math.sin(angle) * reach * 100).toFixed(1) + '%',
        s: 'calc(' + (size * (more ? 1.15 : 1)).toFixed(2) + ' * var(--u))',
        o: (more ? 0.8 + rand() * 0.2 : dust ? 0.55 + rand() * 0.4 : 0.6 + rand() * 0.4).toFixed(2),
        gt: (3.2 + rand() * 3.4).toFixed(1) + 's',
        gd: (-rand() * 6.6).toFixed(1) + 's'
      });
    }
  }

  document.querySelectorAll('.orb__sparks').forEach(function (box, index) {
    const rand = seeded(31 + index * 17);
    const more = document.createElement('span');
    more.className = 'orb__more';
    scatter(box, Number(box.dataset.count), rand, box.dataset.tone, Number(box.dataset.pace), false);
    scatter(more, Number(box.dataset.more), rand, box.dataset.tone, Number(box.dataset.pace), true);
    box.appendChild(more);
  });

  document.querySelectorAll('.palace').forEach(function (box, index) {
    const rand = seeded(53 + index * 19);
    const palms = rows(box.dataset.palms);
    const lamps = rows(box.dataset.lamps);
    const grove = palms.shift();
    const sheet = lamps.shift();
    palms.forEach(function (v, k) {
      const start = gust + (index ? 0.3 : 1.35) + k * 0.1;
      const palm = make(box, 'palm', Object.assign(place(v), {
        fx: ((v[6] - v[0]) / v[2] * 100).toFixed(1) + '%',
        fy: ((v[7] - v[1]) / v[3] * 100).toFixed(1) + '%',
        wd: start.toFixed(2) + 's'
      }));
      for (let i = 0; i < 4; i++) {
        make(palm, i ? 'frond' : '', Object.assign(cut(grove, v[2], v[3], i * (v[2] + 4), v[8]), {
          cx: ((v[4] - v[0]) / v[2] * 100).toFixed(1) + '%',
          cy: ((v[5] - v[1]) / v[3] * 100).toFixed(1) + '%',
          a: (-[0, 7, 10.5, 5.5][i] * (0.85 + rand() * 0.3)).toFixed(1),
          wd: (start + i * 0.09).toFixed(2) + 's'
        }));
      }
    });
    lamps.forEach(function (v) {
      const pace = [12, 16, 10][v[6]] + rand() * [6, 8, 5][v[6]];
      make(box, 'lamp' + (rand() < 0.5 ? ' lamp--back' : ''), Object.assign(place(v), cut(sheet, v[2] * 0.75, v[3] * 0.75, v[4], v[5]), {
        ft: pace.toFixed(2) + 's',
        fd: (-rand() * pace).toFixed(2) + 's',
        fa: ([0.44, 0.36, 0.5][v[6]] + rand() * [0.26, 0.22, 0.22][v[6]]).toFixed(2)
      }));
    });
  });

  const sky = document.querySelector('.sky');
  const high = seeded(5);
  for (let i = 0; i < 9; i++) {
    make(sky, 'glint', {
      px: (4 + high() * 92).toFixed(1) + '%',
      py: (4 + high() * 44).toFixed(1) + '%',
      s: 'calc(' + (1.2 + high() * 1.2).toFixed(2) + ' * var(--u))',
      o: (0.5 + high() * 0.4).toFixed(2),
      gt: (5 + high() * 5).toFixed(1) + 's',
      gd: (-high() * 10).toFixed(1) + 's'
    });
  }

  if (!calm.matches) {
    const field = document.querySelector('.sky__field');
    const labels = document.querySelectorAll('.orb__label, .brand');
    const wave = seeded(71);
    const flares = rows(field.dataset.stars).map(function (v, i) {
      return [make(field, 'star' + (i % 3 ? ' star--odd' : ''), {
        px: (v[0] / 19.2).toFixed(2) + '%',
        py: (v[1] / 10.8).toFixed(2) + '%',
        s: (v[2] / 19.2).toFixed(2) + '%',
        td: (glow + (i % 3 === 2 ? 10 : 0) + (1 - v[0] / 1920) * 1.1 + wave() * 0.9).toFixed(2) + 's'
      }), v[0] / 1920, v[1] / 1080, v[2] / 3840];
    });

    function clear() {
      const area = field.getBoundingClientRect();
      const boxes = Array.from(labels, function (el) {
        return el.getBoundingClientRect();
      });
      flares.forEach(function (f) {
        const x = area.left + area.width * f[1];
        const y = area.top + area.height * f[2];
        const pad = area.width * f[3];
        f[0].hidden = boxes.some(function (b) {
          return x > b.left - pad && x < b.right + pad && y > b.top - pad && y < b.bottom + pad + innerHeight * 0.03;
        });
      });
    }

    clear();
    document.fonts.ready.then(clear);
    addEventListener('resize', clear);

    const wind = document.querySelector('.wind');
    const blow = seeded(89);
    [[8, 10, 3.4, 0.6, 0.27, ' gale--haze', 0], [16, 4.4, 1.3, 1, 0.56, '', 0], [22, 2.9, 0.42, 1, 0.88, ' gale--thread', 0],
      [6, 7, 1.1, 1, 0.38, ' gale--echo', 0.45], [8, 5, 0.36, 1, 0.64, ' gale--echo gale--thread', 0.45]].forEach(function (v, n) {
      for (let i = 0; i < v[0]; i++) {
        const at = (i + 0.5) / v[0];
        const body = Math.pow(Math.sin(Math.PI * at), 0.6) * (1 + 0.2 * Math.sin(i * 0.9 + n * 2));
        make(wind, 'gale' + v[5], {
          w: 'calc(' + v[1] + ' * var(--g))', h: 'calc(' + v[2] + ' * var(--g))',
          l: v[3], k: body.toFixed(2), o: (v[4] * body).toFixed(3),
          oy: 'calc(' + (0.3 * Math.sin(i * 0.5 + n * 2.1)).toFixed(2) + ' * var(--g))',
          wd: (gust + v[6] + at * 1.3).toFixed(2) + 's'
        });
      }
    });
    for (let i = 0; i < 10; i++) {
      const size = (0.4 + blow() * 0.5).toFixed(2);
      make(wind, 'gale gale--mote', {
        w: 'calc(' + size + ' * var(--g))', h: 'calc(' + size + ' * var(--g))',
        l: 0.34, k: 1, o: (0.6 + blow() * 0.4).toFixed(2),
        ox: 'calc(' + (blow() * 2 - 1).toFixed(2) + ' * var(--g))',
        oy: 'calc(' + (blow() * 3 - 1.5).toFixed(2) + ' * var(--g))',
        wd: (gust + blow() * 1.7).toFixed(2) + 's'
      });
    }
  }

  const live = document.querySelector('.orb--live');
  const video = live.querySelector('video');
  let wanted = false;
  let ready = calm.matches;
  let warm = false;
  let steady = 0;
  let stage = 0;
  let last = 0;
  let beat = 0;

  function begin() {
    if (ready) return;
    ready = true;
    if (fine) {
      video.pause();
      video.currentTime = 0;
    }
    root.classList.add('is-waking');
    root.classList.remove('is-warming', 'is-priming');
    setTimeout(function () {
      root.classList.remove('is-waking');
    }, 1500);
    flow();
  }

  function flow() {
    if (!pond) return;
    const lead = !document.hidden && document.querySelector('.gale');
    const clock = lead && lead.getAnimations()[0];
    if (lead) beat = clock && clock.currentTime ? clock.currentTime / 1000 : 0;
    pond.postMessage({
      run: ready && !document.hidden && !root.classList.contains('is-paused'),
      t: beat,
      at: performance.timeOrigin + performance.now()
    });
  }

  document.addEventListener('visibilitychange', flow);

  function settle(now) {
    if (ready) return;
    steady = warm && now - last < 24 ? steady + 1 : 0;
    last = now;
    if (steady > 8) {
      if (stage > 1 || !fine) return begin();
      stage++;
      steady = 0;
      root.classList.toggle('is-priming', stage === 1);
    }
    requestAnimationFrame(settle);
  }

  if (!ready) {
    root.classList.add('is-warming');
    if (fine) {
      video.addEventListener('playing', function () {
        warm = true;
      }, { once: true });
      video.play().catch(function () {});
    } else {
      warm = true;
    }
    requestAnimationFrame(settle);
    setTimeout(begin, 2500);
  }

  function show() {
    if (!ready || calm.matches || root.classList.contains('is-paused')) return;
    wanted = true;
    video.play().catch(function () {});
  }

  function hide() {
    wanted = false;
    live.classList.remove('is-playing');
  }

  video.addEventListener('playing', function () {
    if (wanted) live.classList.add('is-playing');
  });

  video.parentElement.addEventListener('transitionend', function () {
    if (wanted) return;
    video.pause();
    video.currentTime = 0;
  });

  live.addEventListener('pointerenter', function (event) {
    if (event.pointerType === 'mouse') show();
  });
  live.addEventListener('pointerleave', hide);
  live.addEventListener('focus', function () {
    if (live.matches(':focus-visible')) show();
  });
  live.addEventListener('blur', hide);

  const motion = document.querySelector('.motion');
  motion.addEventListener('click', function () {
    const paused = root.classList.toggle('is-paused');
    motion.setAttribute('aria-pressed', String(paused));
    motion.textContent = paused ? 'Play animation' : 'Pause animation';
    if (paused) hide();
    flow();
  });
})();
