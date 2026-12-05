const SIZE = 120;
const LEFT = 48;
const RIGHT = 12;

const css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();

export function chartIndex(canvas, clientX, count) {
  const box = canvas.getBoundingClientRect();
  const slot = Math.round(((clientX - box.left - LEFT) / (box.width - LEFT - RIGHT)) * (SIZE - 1));
  const index = slot - (SIZE - count);
  return index >= 0 && index < count ? index : -1;
}

export function drawChart(canvas, points, hover = -1) {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';

  const x = (i) => LEFT + ((SIZE - points.length + i) / (SIZE - 1)) * (width - LEFT - RIGHT);
  const split = Math.round(height * 0.6);
  const top = { y0: 24, y1: split - 8 };
  const low = { y0: split + 32, y1: height - 28 };

  const peak = Math.max(10, ...points.map((p) => p.estimate / 1e6));
  const decades = Math.ceil(Math.log10(peak)) + 1;
  const rate = (bps) => top.y1 - ((Math.log10(Math.max(bps / 1e6, 0.1)) + 1) / decades) * (top.y1 - top.y0);
  const most = Math.max(10, Math.ceil(Math.max(...points.map((p) => p.buffer)) / 10) * 10);
  const buffer = (s) => low.y1 - (Math.max(s, 0) / most) * (low.y1 - low.y0);

  const axis = (box, title, ticks, y, text) => {
    ctx.fillStyle = css(canvas, '--muted');
    ctx.textAlign = 'left';
    ctx.fillText(title, LEFT, box.y0 - 14);
    ctx.textAlign = 'right';
    ctx.strokeStyle = css(canvas, '--line');
    ctx.lineWidth = 1;
    for (const t of ticks) {
      const py = Math.round(y(t)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(LEFT, py);
      ctx.lineTo(width - RIGHT, py);
      ctx.stroke();
      ctx.fillText(text(t), LEFT - 8, py);
    }
  };

  const line = (key, y, color) => {
    ctx.strokeStyle = css(canvas, color);
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p[key])) : ctx.moveTo(x(i), y(p[key]))));
    ctx.stroke();
    if (hover < 0) return;
    ctx.beginPath();
    ctx.arc(x(hover), y(points[hover][key]), 5, 0, Math.PI * 2);
    ctx.fillStyle = css(canvas, color);
    ctx.strokeStyle = css(canvas, '--surface');
    ctx.fill();
    ctx.stroke();
  };

  const rates = Array.from({ length: decades + 1 }, (_, k) => 10 ** (k - 1) * 1e6);
  axis(top, 'Bitrate, Mbps (log scale)', rates, rate, (t) => String(t / 1e6));
  axis(low, 'Buffer, seconds', [0, most / 2, most], buffer, String);

  if (hover >= 0) {
    const px = Math.round(x(hover)) + 0.5;
    ctx.strokeStyle = css(canvas, '--muted');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, top.y0);
    ctx.lineTo(px, low.y1);
    ctx.stroke();
  }
  ctx.fillStyle = css(canvas, '--muted');
  ctx.textAlign = 'left';
  ctx.fillText('120 s ago', LEFT, height - 10);
  ctx.textAlign = 'right';
  ctx.fillText('now', width - RIGHT, height - 10);
  if (!points.length) return;
  line('bitrate', rate, '--series-2');
  line('estimate', rate, '--series-1');
  line('buffer', buffer, '--series-3');
}
