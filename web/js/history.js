const KEY = '4s-history';

export function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

function store(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {}
}

export function savePos(id, title, pos, dur) {
  if (!dur || !Number.isFinite(dur)) return;
  const list = loadHistory().filter((x) => x.id !== id);
  list.unshift({ id, title, pos: Math.floor(pos), dur: Math.floor(dur), at: Date.now() });
  store(list);
}

export function resumePos(id, dur) {
  const it = loadHistory().find((x) => x.id === id);
  return it && it.pos > 10 && it.pos < dur - 10 ? it.pos : 0;
}

export function track(video, id, title) {
  let last = 0;
  video.addEventListener('timeupdate', () => {
    if (Math.abs(video.currentTime - last) >= 5) {
      last = video.currentTime;
      savePos(id, title, last, video.duration);
    }
  });
  addEventListener('pagehide', () => savePos(id, title, video.currentTime, video.duration));
}

export const removeItem = (id) => store(loadHistory().filter((x) => x.id !== id));
export const clearHistory = () => store([]);
