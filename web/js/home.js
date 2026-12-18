(function () {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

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
    return text ? text.split(';').map(function (row) {
      return row.split(',').map(Number);
    }) : [];
  }

  document.querySelectorAll('.palace').forEach(function (box, index) {
    const rand = seeded(53 + index * 19);
    rows(box.dataset.lamps).forEach(function (v) {
      const kind = v[4];
      const pace = [12, 16, 10][kind] + rand() * [6, 8, 5][kind];
      make(box, 'lamp', {
        x: (v[0] / 8.4).toFixed(3) + '%',
        y: (v[1] / 10).toFixed(2) + '%',
        w: (v[2] / 8.4).toFixed(3) + '%',
        h: (v[3] / 10).toFixed(2) + '%',
        ft: pace.toFixed(2) + 's',
        fd: (-rand() * pace).toFixed(2) + 's',
        fa: ([0.44, 0.36, 0.5][kind] + rand() * [0.26, 0.22, 0.22][kind]).toFixed(2)
      });
    });
  });

  document.querySelectorAll('.orb__stars').forEach(function (box, index) {
    const rand = seeded(31 + index * 17);
    const live = index === 0;
    const pace = Number(box.dataset.pace);
    const lanes = [];
    for (let i = 0; i < Number(box.dataset.count); i++) {
      const lane = i % 4;
      if (!lanes[lane]) {
        lanes[lane] = make(box, 'orbit' + (lane % 2 ? ' orbit--back' : ''), {
          ot: (pace * (1 + lane * 0.24)).toFixed(1) + 's'
        });
      }
      const reach = (live ? 0.8 : 0.66) + lane * 0.07 + rand() * 0.1;
      const angle = rand() * Math.PI * 2;
      const kind = i % 5 === 4 ? ' spark--glim' : i % 3 === 2 ? ' spark--five' : '';
      const size = kind === ' spark--glim' ? 0.5 + rand() * 0.3 : 1.2 + Math.pow(rand(), 2) * (live ? 1.8 : 1.2);
      make(lanes[lane], 'spark' + kind, {
        px: (50 + Math.cos(angle) * reach * 100).toFixed(1) + '%',
        py: (50 + Math.sin(angle) * reach * 100).toFixed(1) + '%',
        s: 'calc(' + size.toFixed(2) + ' * var(--u))',
        r: (rand() * 70 - 35).toFixed(0) + 'deg',
        o: (0.55 + rand() * 0.45).toFixed(2),
        gt: (3.4 + rand() * 3.6).toFixed(1) + 's',
        gd: (-rand() * 7).toFixed(1) + 's'
      });
    }
  });

  if (!calm.matches) {
    const field = document.querySelector('.sky__field');
    const labels = document.querySelectorAll('.orb__label, .title');
    const wave = seeded(71);
    const flares = rows(field.dataset.stars).map(function (v, i) {
      return [make(field, 'star' + (v[3] === 5 ? ' star--five' : '') + (i % 3 === 2 ? ' star--odd' : ''), {
        px: (v[0] / 19.2).toFixed(2) + '%',
        py: (v[1] / 10.8).toFixed(2) + '%',
        s: (v[2] / 19.2).toFixed(2) + '%',
        td: (2 + (1 - v[0] / 1920) * 1.1 + wave() * 9).toFixed(2) + 's'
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
          return x > b.left - pad && x < b.right + pad && y > b.top - pad && y < b.bottom + pad;
        });
      });
    }

    clear();
    document.fonts.ready.then(clear);
    addEventListener('resize', clear);
  }

  const live = document.querySelector('.orb--live');
  const video = live.querySelector('video');
  let wanted = false;
  let ready = calm.matches;
  let warm = false;
  let steady = 0;
  let stage = 0;
  let last = 0;

  function begin() {
    if (ready) return;
    ready = true;
    if (fine) {
      video.pause();
      video.currentTime = 0;
    }
    root.classList.remove('is-warming', 'is-priming');
  }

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
  });
})();
