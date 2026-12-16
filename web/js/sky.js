export function startSky(canvas) {
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stars = [];
  let comet = null;
  let held = false;
  let visible = true;
  let width = 0;
  let height = 0;

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars = Array.from({ length: Math.round((width * height) / 4500) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.85,
      r: Math.random() * 1.3 + 0.2,
      phase: Math.random() * 6.3,
      speed: Math.random() * 1.4 + 0.4,
    }));
    if (still) draw(0);
  }

  function drawComet(t) {
    if (!comet && Math.random() < 0.004) {
      comet = { x: width * (0.3 + Math.random() * 0.7), y: height * Math.random() * 0.3, t };
    }
    if (!comet) return;
    const p = (t - comet.t) / 1.2;
    if (p > 1) {
      comet = null;
      return;
    }
    const x = comet.x - p * 280;
    const y = comet.y + p * 130;
    const tail = ctx.createLinearGradient(x, y, x + 110, y - 51);
    tail.addColorStop(0, 'rgba(255, 226, 168, 0.95)');
    tail.addColorStop(1, 'rgba(255, 226, 168, 0)');
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 110, y - 51);
    ctx.stroke();
  }

  function draw(time) {
    if (document.documentElement.classList.contains('intro-hold')) {
      if (held) return requestAnimationFrame(draw);
      held = true;
    }
    const t = time / 1000;
    ctx.clearRect(0, 0, width, height);
    for (const s of stars) {
      ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(s.phase + t * s.speed));
      ctx.fillStyle = s.r > 1.2 ? '#ffe2a8' : '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.283);
      ctx.fill();
    }
    if (still) return;
    drawComet(t);
    if (visible) requestAnimationFrame(draw);
  }

  resize();
  addEventListener('resize', resize);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was && !still) requestAnimationFrame(draw);
  }).observe(canvas);
  if (!still) requestAnimationFrame(draw);
}
