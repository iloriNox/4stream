export function startGlow(video, target) {
  const canvas = document.createElement('canvas');
  canvas.width = 24;
  canvas.height = 6;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  function average(data, from) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let y = 0; y < 6; y++) {
      for (let x = from; x < from + 8; x++) {
        const i = (y * 24 + x) * 4;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
    }
    return `rgb(${Math.round(r / 48)} ${Math.round(g / 48)} ${Math.round(b / 48)})`;
  }

  setInterval(() => {
    if (video.paused || video.readyState < 2 || document.hidden) return;
    try {
      ctx.drawImage(video, 0, 0, 24, 6);
      const data = ctx.getImageData(0, 0, 24, 6).data;
      target.style.setProperty('--amb-l', average(data, 0));
      target.style.setProperty('--amb-c', average(data, 8));
      target.style.setProperty('--amb-r', average(data, 16));
    } catch {}
  }, 800);
}
