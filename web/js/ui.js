import { MEDIA, ORIGIN } from '../config.js';

export const $ = (id) => document.getElementById(id);

export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60));
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${m.padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export function ago(ms) {
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} h ago`;
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export async function getJson(path) {
  const response = await fetch(`${ORIGIN}${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export const thumbOf = (id) => `${MEDIA}/hls/${id}/thumb.jpg`;
export const liveThumb = (name) => `${thumbOf(name)}?t=${Math.floor(Date.now() / 10000)}`;

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('class', 'i');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `img/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

export function say(id, text, kind = '') {
  $(id).textContent = text;
  $(id).dataset.kind = kind;
}

export function button(text, name, onClick, extra = '') {
  const b = el('button', `btn btn-ghost ${extra}`.trim());
  b.type = 'button';
  b.append(icon(name), text);
  b.addEventListener('click', onClick);
  return b;
}

export function setIcon(target, name) {
  target.querySelector('use').setAttribute('href', `img/icons.svg#${name}`);
}

export function card({ href, title, meta, image, badge, live, progress, mark }) {
  const link = el(href ? 'a' : 'div', 'card');
  if (href) link.href = href;
  const thumb = el('div', 'thumb');
  const frame = el('div', 'thumb-frame');
  const fallback = el('div', 'thumb-icon');
  fallback.append(icon(mark || (live ? 'radio' : 'film')));
  frame.append(fallback);
  if (image) {
    const img = el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.src = image;
    img.onerror = () => img.remove();
    frame.append(img);
  }
  if (progress) {
    const bar = el('div', 'progress');
    bar.append(el('i'));
    bar.firstChild.style.width = `${Math.round(progress * 100)}%`;
    frame.append(bar);
  }
  thumb.append(frame);
  const genie = el('i', 'genie');
  genie.setAttribute('aria-hidden', 'true');
  thumb.append(genie);
  if (live) thumb.append(el('span', 'badge badge-live', 'Live'));
  if (badge) thumb.append(el('span', 'badge duration', badge));
  const body = el('div', 'card-body');
  body.append(el('strong', '', title), el('span', '', meta));
  link.append(thumb, body);
  return link;
}

const STAMP = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
const stamp = (ms) => new Date(ms).toLocaleString('en-GB', STAMP);
export const kindOf = (v) => (v.source === 'live' ? 'Live recording' : v.guest ? 'Guest upload' : 'Upload');
export const vodTitle = (v) => (v.source === 'live' ? `${v.title} · ${stamp(v.createdAt)}` : v.title);

export const vodCard = (v) => card({
  href: `watch.html?v=vod-${encodeURIComponent(v.id)}`,
  title: vodTitle(v),
  meta: `${kindOf(v)} · ${ago(v.createdAt)}`,
  image: thumbOf(`vod-${v.id}`),
  badge: clock(v.duration),
});

export const item = (child) => {
  const li = el('li');
  li.append(child);
  return li;
};

export function reveal(nodes) {
  [...nodes].forEach((node, i) => {
    node.classList.add('reveal');
    node.style.setProperty('--i', i);
  });
}

export function toast(text) {
  let box = document.querySelector('.toast');
  if (!box) {
    box = el('div', 'toast');
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  box.textContent = text;
  box.classList.add('show');
  clearTimeout(box.timer);
  box.timer = setTimeout(() => box.classList.remove('show'), 2200);
}
