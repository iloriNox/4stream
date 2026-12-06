const t = document.getElementById('t');
setInterval(() => {
  const d = new Date();
  t.textContent = `${d.toTimeString().slice(0, 8)}.${Math.floor(d.getMilliseconds() / 100)}`;
}, 50);
