(function () {
  const box = document.createElement('div');
  const kinds = ['dust__glint', 'dust__dot', 'dust__star', 'dust__dot'];
  let seed = 11;
  const rand = function () {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  box.className = 'dust';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 40; i++) {
    const star = document.createElement('i');
    const kind = kinds[i % kinds.length];
    const size = kind === 'dust__dot' ? 2 + rand() * 3 : 6 + rand() * 6;
    star.className = kind;
    star.style.setProperty('--x', (rand() * 100).toFixed(2) + '%');
    star.style.setProperty('--y', (rand() * 96).toFixed(2) + '%');
    star.style.setProperty('--s', size.toFixed(1) + 'px');
    star.style.setProperty('--t', (4.2 + rand() * 1.6).toFixed(2) + 's');
    star.style.setProperty('--d', (-rand() * 5).toFixed(2) + 's');
    box.append(star);
  }
  document.body.prepend(box);
})();
