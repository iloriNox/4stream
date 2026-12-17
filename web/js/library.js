import { ORIGIN } from '../config.js';
import { api, guest } from './guest.js';
import { guard } from './health.js';
import { $, ago, button, card, clock, el, getJson, item, reveal, say, thumbOf, vodCard, vodTitle } from './ui.js';
import { postFile, removeVideo, renameVideo, size } from './videos.js';

const tabs = [['All', '', ''], ['Live recordings', 'live', '#live'], ['Uploads', 'upload', '#uploads']];
const STATE = { uploading: ['Uploading', 'upload'], converting: ['Converting', 'refresh-cw'],
  processing: ['Processing', 'sparkles'], failed: ['Failed, try another file', 'x'] };
let source = '';
let loaded = false;
let all = [];
let me = null;
let sending = null;
let before = null;
let shownGrid = '';
let shownMine = '';

const words = () => $('search').value.trim().toLowerCase();
const found = (v) => vodTitle(v).toLowerCase().includes(words());
const plural = (n) => `${n} video${n === 1 ? '' : 's'}`;
const busy = (v) => v.status === 'uploading' || v.status === 'converting';
const pending = (v) => busy(v) || v.status === 'processing';
const own = () => (me ? me.videos : []);
const mine = () => (sending ? [sending, ...own().filter((v) => v.status !== 'uploading')] : own());

function lock() {
  if (!me) return '';
  if (own().some(busy)) return 'One upload at a time. You can add the next video when this one says Processing.';
  if (me.count >= me.limits.count) return `You can keep ${me.limits.count} videos. Delete one to upload another.`;
  if (me.bytes >= me.limits.bytes) return `Your ${size(me.limits.bytes)} is full. Delete a video to make room.`;
  return '';
}

function check(file) {
  if (file.type && !file.type.startsWith('video/')) return 'Pick a video file: MP4, MOV, MKV or WebM.';
  if (file.size > me.limits.file) return `This file is over ${size(me.limits.file)}. Pick a shorter or smaller video.`;
  const left = me.limits.bytes - me.bytes;
  if (file.size > left) return `You have ${size(left)} left. Delete a video or pick a smaller file.`;
  return '';
}

function render(animate) {
  const uploads = source === 'upload';
  const ids = new Set(own().map((v) => v.id));
  const shown = all.filter((v) => v.status === 'ready' && (!source || v.source === source) && found(v)
    && !(uploads && ids.has(v.id)));
  const sig = JSON.stringify([source, shown.map((v) => [v.id, v.title])]);
  if (sig !== shownGrid) {
    shownGrid = sig;
    $('videos').replaceChildren(...shown.map((v) => item(vodCard(v))));
    if (animate) reveal($('videos').children);
  }
  const ready = uploads ? mine().filter((v) => v.status === 'ready' && found(v)).length : 0;
  const waiting = all.filter((v) => (v.status === 'converting' || v.status === 'processing')
    && (!source || v.source === source)).length;
  $('count').textContent = plural(shown.length + ready) + (waiting ? ` · ${waiting} still processing` : '');
  $('others').hidden = !uploads || !shown.length;
  const searching = Boolean(words());
  $('empty').hidden = uploads ? !searching || shown.length > 0 || mine().some(found) : shown.length > 0;
  $('empty-title').textContent = searching ? 'No videos match your search.' : 'Nothing here yet.';
  $('empty-text').textContent = searching ? 'Try another word, or clear the search.'
    : 'When a live stream ends, its recording appears here within about a minute.';
}

function meter(name, used, max, text) {
  $(`use-${name}`).textContent = text;
  $(`${name}-bar`).style.setProperty('--v', Math.min(1, used / max));
  $(`${name}-bar`).toggleAttribute('data-full', used >= max);
}

function action(text, mark, label, run, extra) {
  const b = button(text, mark, run, extra);
  b.setAttribute('aria-label', label);
  return b;
}

async function drop(v) {
  if (!(await removeVideo(v, api, () => {}))) return;
  await refresh();
  ($('upload-pick').disabled ? $('uploads-title') : $('upload-pick')).focus();
}

function ownItem(v) {
  const li = el('li');
  li.dataset.id = v.id;
  if (v.status === 'ready') {
    li.append(card({ href: `watch.html?v=vod-${encodeURIComponent(v.id)}`, title: v.title,
      meta: [v.bytes && size(v.bytes), ago(v.createdAt)].filter(Boolean).join(' · '),
      image: thumbOf(`vod-${v.id}`), badge: clock(v.duration) }));
  } else {
    const [text, mark] = STATE[v.status] || [v.status, 'film'];
    const meta = v.status === 'uploading' ? `Uploading ${v.progress}%` : `${text} · ${ago(v.createdAt)}`;
    const box = card({ title: v.title, meta, mark });
    box.classList.add(v.status === 'failed' ? 'is-failed' : 'is-busy');
    if (v.status !== 'failed') {
      const bar = el('div', v.status === 'uploading' ? 'progress' : 'progress is-wait');
      bar.append(el('i'));
      if (v.status === 'uploading') bar.firstChild.style.width = `${v.progress}%`;
      box.querySelector('.thumb-frame').append(bar);
    }
    li.append(box);
  }
  const row = el('div', 'card-actions');
  if (v === sending) row.append(action('Cancel', 'x', `Cancel the upload of ${v.title}`, () => v.xhr.abort()));
  else if (v.status !== 'uploading') {
    row.append(action('Rename', 'settings-2', `Rename ${v.title}`, () => renameVideo(v, api, refresh)),
      action('Delete', 'trash-2', `Delete ${v.title}`, () => drop(v), 'btn-danger'));
  }
  if (row.childElementCount) li.append(row);
  return li;
}

function paint(v) {
  const li = $('mine').querySelector(`li[data-id="${CSS.escape(v.id)}"]`);
  if (!li) return;
  li.querySelector('.progress i').style.width = `${v.progress}%`;
  li.querySelector('.card-body span').textContent = `Uploading ${v.progress}%`;
}

function drawPanel(animate) {
  if (me) {
    meter('count', me.count, me.limits.count, `${me.count} of ${me.limits.count}`);
    meter('bytes', me.bytes, me.limits.bytes, `${size(me.bytes)} of ${size(me.limits.bytes)}`);
  }
  const why = lock();
  $('upload-pick').disabled = !me || Boolean(sending) || Boolean(why);
  $('upload-lock').textContent = why;
  $('upload-lock').hidden = !why || Boolean(sending);
  const list = mine().filter(found);
  const sig = JSON.stringify([words(), list.map((v) => [v.id, v.title, v.status])]);
  if (sig !== shownMine) {
    shownMine = sig;
    $('mine').replaceChildren(...list.map(ownItem));
    if (animate) reveal($('mine').children);
  }
  for (const v of list) if (v.status === 'uploading') paint(v);
  $('mine-empty').hidden = !me || mine().length > 0;
}

function draw(animate = false) {
  if (!loaded) return;
  render(animate);
  drawPanel(animate);
}

async function sync() {
  const sig = own().map((v) => `${v.id}:${v.status}:${v.title}`).join();
  const state = Object.fromEntries(own().map((v) => [v.id, v.status]));
  if (before) {
    const turned = (status) => own().find((v) => v.status === status && before.state[v.id]
      && before.state[v.id] !== status);
    const ready = turned('ready');
    const failed = turned('failed');
    if (sig !== before.sig) all = await getJson('/api/vod').catch(() => all);
    if (ready) say('upload-msg', `"${ready.title}" is ready to watch.`, 'ok');
    if (failed) say('upload-msg', `"${failed.title}" could not be converted. Delete it and try another file.`, 'error');
  }
  before = { sig, state };
}

async function refresh() {
  if (document.hidden || !loaded) return;
  try {
    me = await api('me');
  } catch (err) {
    return say('upload-msg', err.message, 'error');
  }
  await sync();
  draw();
}

async function finish(text, kind) {
  say('upload-msg', text, kind);
  if (kind === '') await new Promise((done) => setTimeout(done, 600));
  me = await api('me').catch(() => me);
  sending = null;
  await sync();
  draw();
}

function progress(p) {
  if (!sending || p === sending.progress) return;
  sending.progress = p;
  paint(sending);
}

function start(file) {
  const title = file.name.replace(/\.[^.]*$/, '').trim().slice(0, 80) || 'video';
  const job = postFile(`${ORIGIN}/api/guest/upload`, file, { 'X-Guest-Id': guest }, progress);
  sending = { id: '', title, status: 'uploading', progress: 0, bytes: file.size, createdAt: Date.now(), xhr: job.xhr };
  say('upload-msg', `Uploading ${title}. Keep this tab open until it reaches 100%.`);
  draw();
  $('mine').firstElementChild?.classList.add('reveal');
  job.done.then(() => finish('Uploaded. It is converting now and plays in a few minutes.', 'ok'),
    (err) => finish(err.message, err.name === 'AbortError' ? '' : 'error'));
}

function show(value) {
  source = value;
  for (const chip of $('filter').children) chip.setAttribute('aria-pressed', String(chip.dataset.value === value));
  $('upload-panel').hidden = value !== 'upload';
  draw(true);
}

const fromHash = () => (tabs.find((t) => t[2] && t[2] === location.hash) || tabs[0])[1];

for (const [text, value, hash] of tabs) {
  const chip = el('button', 'chip', text);
  chip.type = 'button';
  chip.dataset.value = value;
  chip.addEventListener('click', () => {
    history.replaceState(null, '', hash || location.pathname + location.search);
    show(value);
    if (value === 'upload') refresh();
  });
  $('filter').append(chip);
}
show(fromHash());
addEventListener('hashchange', () => show(fromHash()));
$('search').addEventListener('input', () => draw(true));
$('upload-pick').addEventListener('click', () => $('upload-file').click());
$('upload-file').addEventListener('change', () => {
  const file = $('upload-file').files[0];
  $('upload-file').value = '';
  if (!file || !me || sending) return;
  const why = lock() || check(file);
  if (why) return say('upload-msg', why, 'error');
  start(file);
});
document.addEventListener('visibilitychange', refresh);
setInterval(() => (!me || sending || own().some(pending)) && refresh(), 3000);

guard(async () => {
  [all, me] = await Promise.all([getJson('/api/vod'), api('me').catch(() => null)]);
  await sync();
  loaded = true;
  draw(true);
});
