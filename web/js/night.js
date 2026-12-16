(function () {
  const sky = document.createElement('div');
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  sky.className = 'night';
  sky.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 16; i++) {
    const star = document.createElement('i');
    const size = 10 + rand() * 14;
    if (i % 4 === 0) star.className = 'gold';
    star.style.setProperty('--x', (3 + rand() * 94).toFixed(1) + '%');
    star.style.setProperty('--y', (6 + Math.pow(rand(), 1.4) * 88).toFixed(1) + '%');
    star.style.setProperty('--s', size.toFixed(1) + 'px');
    star.style.setProperty('--o', (0.45 + rand() * 0.45).toFixed(2));
    star.style.setProperty('--t', (5 + rand() * 6).toFixed(1) + 's');
    star.style.setProperty('--d', (-rand() * 11).toFixed(1) + 's');
    sky.append(star);
  }
  document.body.prepend(sky);
})();
