import { ORIGIN } from '../config.js';
import { $, el, say } from './ui.js';
import { sendFile, size, videoRow } from './videos.js';

const guest = guestId();
let shown = '';

function guestId() {
  try {
    const saved = localStorage.getItem('4s-guest');
    if (saved) return saved;
  } catch {}
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem('4s-guest', id);
  } catch {}
  return id;
}

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${ORIGIN}/api/guest/${path}`, {
    method,
    cache: 'no-store',
    headers: { 'X-Guest-Id': guest, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error('The server is not reachable. Check your internet and try again.');
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The server answered ${response.status}. Try again.`);
  return data;
}

function draw(me) {
  const { count, bytes, limits } = me;
  $('usage').textContent = `${count} of ${limits.count} videos · ${size(bytes)} of ${size(limits.bytes)} used`;
  const full = Math.max(count / limits.count, bytes / limits.bytes);
  $('usage-bar').firstElementChild.style.width = `${Math.min(100, Math.round(100 * full))}%`;
  const sig = JSON.stringify(me.videos.map((v) => [v.id, v.title, v.status, v.progress]));
  if (sig === shown) return;
  shown = sig;
  const list = me.videos.length ? me.videos.map((v) => videoRow(v, api, refresh))
    : [el('li', 'muted', 'No uploads from this browser yet. Pick a file above.')];
  $('video-list').replaceChildren(...list);
}

async function refresh() {
  if (document.hidden) return;
  try {
    draw(await api('me'));
  } catch (err) {
    say('usage', err.message, 'error');
  }
}

$('upload-form').addEventListener('submit', (event) => {
  event.preventDefault();
  sendFile(`${ORIGIN}/api/guest/upload`, { 'X-Guest-Id': guest }, 2e8, refresh);
});
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 3000);
refresh();
