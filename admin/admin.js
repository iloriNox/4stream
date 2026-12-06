import { $, el, toast, clock } from '/js/ui.js';
import { drawQR, larixLink } from '/js/share.js';

const TABS = ['overview', 'channels', 'restream', 'quality', 'videos', 'srt', 'logs', 'account'];
const REPEAT = { overview: 2000, videos: 3000, logs: 3000 };
const STATUS = { uploading: 'Uploading', converting: 'Converting', processing: 'Making HLS', ready: 'Ready',
  failed: 'Failed' };
const host = location.hostname;
const points = { cpu: [], bw: [] };
let current = '';
let timer = 0;

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`/api/admin/${path}`, {
    method,
    cache: 'no-store',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401 && path !== 'login') {
    showLogin();
    throw new Error('Please log in');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `Error ${response.status}`);
  return data;
}

const post = (path, body) => api(path, { method: 'POST', body });

async function act(work, done) {
  try {
    await work();
    if (done) toast(done);
    return true;
  } catch (err) {
    toast(err.message);
    return false;
  }
}

function ask(text, label) {
  const box = $('confirm');
  $('confirm-text').textContent = text;
  $('confirm-ok').textContent = label;
  box.returnValue = '';
  box.showModal();
  return new Promise((resolve) => {
    box.addEventListener('close', () => resolve(box.returnValue === 'ok'), { once: true });
  });
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('class', 'i');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `/img/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

function button(label, name, onClick, extra = '') {
  const node = el('button', `btn ${extra}`.trim());
  node.type = 'button';
  if (name) node.append(icon(name));
  node.append(el('span', '', label));
  node.addEventListener('click', onClick);
  return node;
}

function toggle(checked, label, onChange) {
  const wrap = el('label', 'switch');
  const input = el('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.setAttribute('role', 'switch');
  input.setAttribute('aria-label', label);
  input.addEventListener('change', async () => {
    if (!(await onChange(input.checked))) input.checked = !input.checked;
  });
  wrap.append(input);
  return wrap;
}

function field(label, input) {
  const box = el('div', 'field');
  const tag = el('label', '', label);
  input.id ||= `f-${Math.random().toString(36).slice(2, 9)}`;
  tag.htmlFor = input.id;
  box.append(tag, input);
  return box;
}

function input(value, type = 'text') {
  const node = el('input');
  node.type = type;
  node.value = value ?? '';
  return node;
}

function select(options, value) {
  const node = el('select');
  for (const [key, text] of options) {
    const option = el('option', '', text);
    option.value = key;
    node.append(option);
  }
  node.value = value;
  return node;
}

function cells(tr, values) {
  for (const value of values) {
    const td = el('td');
    td.append(value ?? '');
    tr.append(td);
  }
  return tr;
}

function state(kind, text) {
  const node = el('span', 'state', text);
  node.dataset.state = kind;
  return node;
}

async function copyText(text, what) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = el('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  toast(`${what} copied`);
}

function drawLine(canvas, values, { max, unit, read }) {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const step = 10 ** Math.floor(Math.log10(Math.max(1, ...values)));
  const top = max || Math.ceil(Math.max(1, ...values) / step) * step;
  const [left, right, y0, y1] = [44, 8, 8, height - 22];
  const x = (i) => left + ((30 - values.length + i) / 29) * (width - left - right);
  const y = (v) => y1 - (Math.min(v, top) / top) * (y1 - y0);
  ctx.font = '12px Manrope, system-ui, sans-serif';
  ctx.fillStyle = color('--muted');
  ctx.strokeStyle = color('--line');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const f of [0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(left, Math.round(y(top * f)) + 0.5);
    ctx.lineTo(width - right, Math.round(y(top * f)) + 0.5);
    ctx.stroke();
    ctx.fillText(`${Number((top * f).toFixed(1))}`, left - 8, y(top * f));
  }
  ctx.textBaseline = 'top';
  ctx.fillText('now', width - right, y1 + 6);
  ctx.textAlign = 'left';
  ctx.fillText('60 s ago', left, y1 + 6);
  if (values.length > 1) {
    ctx.strokeStyle = color('--series-1');
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    values.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
    ctx.stroke();
  }
  const show = (i) => {
    const ago = (values.length - 1 - i) * 2;
    read.textContent = `${ago ? `${ago} s ago` : 'Now'}: ${Number(values[i].toFixed(2))} ${unit}`;
  };
  if (values.length) show(values.length - 1);
  canvas.onpointermove = (event) => {
    const box = canvas.getBoundingClientRect();
    const slot = Math.round(((event.clientX - box.left - left) / (box.width - left - right)) * 29);
    const i = slot - (30 - values.length);
    if (i >= 0 && i < values.length) show(i);
  };
  canvas.onpointerleave = () => values.length && show(values.length - 1);
}

const mbps = (bps) => `${(bps / 1e6).toFixed(2)} Mbps`;
const gb = (n) => `${(n / 1e9).toFixed(1)} GB`;
const keep = (list, value) => {
  list.push(value);
  if (list.length > 30) list.shift();
};

async function loadOverview() {
  const response = await fetch('/api/stats', { cache: 'no-store' });
  const stats = await response.json();
  const h = stats.host;
  if ('cpu' in h) {
    $('cpu').textContent = `${h.cpu} %`;
    $('mem').textContent = `${gb(h.memUsed)} / ${gb(h.memTotal)}`;
    $('rx').textContent = mbps(h.rxBps);
    $('tx').textContent = mbps(h.txBps);
    $('disk').textContent = `${gb(h.diskFree)} / ${gb(h.diskTotal)}`;
    $('disk-tile').classList.toggle('low', h.diskFree < 2e9);
    $('disk-warn').hidden = h.diskFree >= 2e9;
    keep(points.cpu, h.cpu);
  }
  keep(points.bw, stats.streams.reduce((sum, s) => sum + s.bwIn, 0) / 1e6);
  drawLine($('cpu-chart'), points.cpu, { max: 100, unit: '%', read: $('cpu-read') });
  drawLine($('bw-chart'), points.bw, { unit: 'Mbps', read: $('bw-read') });
  $('live-rows').replaceChildren(...stats.streams.map((s) => cells(el('tr'), [s.name, `${s.width}x${s.height}`,
    s.fps, s.codec, mbps(s.bwIn), clock(s.timeMs / 1000), s.viewers, s.watching,
    stats.relays.filter((r) => r.startsWith(`${s.name}|`)).map((r) => r.split('|')[1]).join(', ') || '-'])));
  $('no-live').hidden = stats.streams.length > 0;
  $('updated').textContent = `Updated ${new Date(stats.at).toLocaleTimeString('en-GB')}`;
}

function channelRow(c) {
  const tr = el('tr');
  const link = el('a', '', c.name);
  link.href = `/watch.html?c=${encodeURIComponent(c.name)}`;
  const hidden = '•'.repeat(12);
  const key = el('span', 'key', hidden);
  const keyBox = el('div', 'actions-cell key-cell');
  const show = button('Show', 'eye', () => {
    const open = key.textContent === hidden;
    key.textContent = open ? c.key : hidden;
    show.querySelector('span').textContent = open ? 'Hide' : 'Show';
  }, 'btn-ghost');
  keyBox.append(key, show, button('Copy', 'copy', () => copyText(c.key, 'Stream key'), 'btn-ghost'));
  const record = toggle(c.record, `Record channel ${c.name}`, (on) => act(() => post('channels/record',
    { name: c.name, on }), `Recording ${on ? 'on' : 'off'} for ${c.name}`));
  const actions = el('div', 'actions-cell');
  actions.append(
    button('New key', 'key-round', async () => {
      const text = `Make a new stream key for ${c.name}? OBS and Larix must use the new key from the next stream.`;
      if (await ask(text, 'Make new key')) {
        await act(async () => {
          await post('channels/key', { name: c.name });
          await loadChannels();
        }, 'New key saved');
      }
    }),
    button('Larix QR', 'qr-code', () => {
      $('qr-title').textContent = `Larix QR · ${c.name}`;
      drawQR($('qr-box'), larixLink(host, c.key, c.srtPass));
      $('qr-dialog').showModal();
    }),
    button('Delete', 'trash-2', async () => {
      if (await ask(`Delete channel ${c.name}? Its stream key stops working.`, 'Delete channel')) {
        await act(async () => { await post('channels/delete', { name: c.name }); await loadChannels(); }, 'Deleted');
      }
    }, 'btn-danger'),
  );
  return cells(tr, [link, state(c.live ? 'live' : 'off', c.live ? 'Live' : 'Offline'), keyBox, record, actions]);
}

async function loadChannels() {
  $('rtmp-url').textContent = `rtmp://${host}/live`;
  $('channel-rows').replaceChildren(...(await api('channels')).map(channelRow));
}

function destForm(d, channels) {
  const form = el('form', 'panel dest');
  const head = el('div', 'panel-head');
  const label = { running: 'Running', retrying: 'Retrying', idle: d.enabled ? 'Waiting for live' : 'Off' };
  head.append(el('h3', '', d.name), state(d.state === 'idle' && d.enabled ? 'off' : d.state, label[d.state]));
  const channel = select(channels.map((c) => [c.name, c.name]), d.channel);
  const url = input(d.url);
  const key = input('', 'password');
  key.autocomplete = 'off';
  key.placeholder = d.hasKey ? 'Saved. Type a new key to replace it.' : 'Paste the key from the platform';
  const on = el('input');
  on.type = 'checkbox';
  on.checked = d.enabled;
  on.setAttribute('role', 'switch');
  const sw = el('label', 'switch');
  sw.append(on, 'On');
  const save = el('button', 'btn btn-gold', 'Save');
  save.type = 'submit';
  const actions = el('div', 'actions');
  actions.append(sw, save);
  form.append(head, field('Channel', channel), field('Server URL', url), field('Stream key', key), actions);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = { name: d.name, channel: channel.value, url: url.value.trim(), key: key.value, enabled: on.checked };
    if (await act(() => post('destinations', body), `${d.name} saved`)) loadRestream();
  });
  return form;
}

async function loadRestream() {
  const [list, channels] = await Promise.all([api('destinations'), api('channels')]);
  $('dest-list').replaceChildren(...list.map((d) => destForm(d, channels)));
}

function levelRow(l = { height: 240, video: '400k', audio: '64k', enabled: true }) {
  const tr = el('tr');
  const name = el('strong', '', `${l.height}p`);
  const height = input(l.height, 'number');
  Object.assign(height, { min: 144, max: 1080, step: 2 });
  height.addEventListener('input', () => { name.textContent = `${height.value}p`; });
  const video = input(l.video);
  const audio = input(l.audio);
  const on = el('input');
  on.type = 'checkbox';
  on.checked = l.enabled !== false;
  height.setAttribute('aria-label', 'Height in pixels');
  video.setAttribute('aria-label', 'Video bitrate');
  audio.setAttribute('aria-label', 'Audio bitrate');
  on.setAttribute('aria-label', 'Level on');
  const remove = button('Remove', 'x', () => tr.remove(), 'btn-ghost');
  tr.read = () => ({ height: Number(height.value), video: video.value.trim(), audio: audio.value.trim(),
    enabled: on.checked });
  return cells(tr, [name, height, video, audio, on, remove]);
}

async function loadQuality() {
  const data = await api('ladder');
  $('preset').replaceChildren(...data.presets.map((p) => Object.assign(el('option', '', p), { value: p })));
  $('codec').value = data.video.codec;
  $('preset').value = data.video.preset;
  $('ladder-rows').replaceChildren(...data.levels.map((l) => levelRow(l)));
}

function rename(v) {
  const box = $('rename-dialog');
  $('rename-input').value = v.title;
  box.returnValue = '';
  box.showModal();
  box.addEventListener('close', () => {
    if (box.returnValue !== 'ok') return;
    act(async () => { await post('vod/rename', { id: v.id, title: $('rename-input').value }); await loadVideos(); },
      'Title saved');
  }, { once: true });
}

function vodRow(v) {
  const tr = el('tr');
  const title = el('div', 'thumb-cell');
  if (v.status === 'ready') {
    const img = el('img');
    img.src = `/hls/vod-${v.id}/thumb.jpg`;
    img.alt = '';
    img.loading = 'lazy';
    const link = el('a', '', v.title);
    link.href = `/watch.html?v=vod-${encodeURIComponent(v.id)}`;
    title.append(img, link);
  } else {
    title.append(el('span', '', v.title));
  }
  const text = v.status === 'uploading' ? `${STATUS.uploading} ${v.progress}%` : STATUS[v.status] || v.status;
  const actions = el('div', 'actions-cell');
  if (v.status !== 'uploading') {
    actions.append(button('Rename', '', () => rename(v)), button('Delete', 'trash-2', async () => {
      if (await ask(`Delete "${v.title}"? The video and its HLS files are removed.`, 'Delete video')) {
        await act(async () => { await post('vod/delete', { id: v.id }); await loadVideos(); }, 'Video deleted');
      }
    }, 'btn-danger'));
  }
  return cells(tr, [title, v.source === 'live' ? 'Live recording' : 'Upload', v.duration ? clock(v.duration) : '-',
    state(v.status, text), actions]);
}

async function loadVideos() {
  if ($('rename-dialog').open || $('confirm').open) return;
  $('vod-rows').replaceChildren(...(await api('vod')).map(vodRow));
}

function upload(file) {
  const bar = $('upload-bar');
  const msg = $('upload-msg');
  const send = $('upload-form').querySelector('button');
  const xhr = new XMLHttpRequest();
  xhr.open('POST', `/api/admin/vod?name=${encodeURIComponent(file.name)}`);
  xhr.upload.onprogress = (event) => {
    bar.value = Math.floor((100 * event.loaded) / event.total);
    msg.textContent = `Uploading ${bar.value}%`;
  };
  xhr.onloadend = () => {
    bar.hidden = true;
    send.disabled = false;
    if (xhr.status === 401) return showLogin();
    const ok = xhr.status === 200;
    msg.dataset.kind = ok ? 'ok' : 'error';
    msg.textContent = ok ? 'Upload done. The server converts it now.'
      : (() => { try { return JSON.parse(xhr.responseText).error; } catch { return 'Upload failed'; } })();
    if (ok) $('upload-form').reset();
    loadVideos();
  };
  bar.hidden = false;
  bar.value = 0;
  send.disabled = true;
  msg.dataset.kind = '';
  xhr.send(file);
}

async function loadSrt() {
  const [s, channels] = await Promise.all([api('srt'), api('channels')]);
  $('srt-port').value = s.port;
  $('srt-latency').value = s.latencyMs;
  $('srt-pass').value = s.passphrase;
  const options = channels.map((c) => Object.assign(el('option', '', c.name), { value: c.name }));
  $('srt-channel').replaceChildren(...options);
  $('srt-channel').value = s.channel;
  $('srt-url').textContent = `srt://${host}:${s.port}`;
}

function logLine(text) {
  try {
    const { t, level, event, ...rest } = JSON.parse(text);
    const extra = Object.entries(rest).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`);
    const time = new Date(t).toLocaleTimeString('en-GB');
    return { level, text: `${time}  ${level.padEnd(5)}  ${event}  ${extra.join(' ')}` };
  } catch {
    return { level: /error|fail/i.test(text) ? 'error' : /warn/i.test(text) ? 'warn' : 'info', text };
  }
}

async function loadLogs(auto) {
  if (auto && !$('log-follow').checked) return;
  const picked = $('log-file').value || 'app.log';
  const data = await api(`logs?file=${encodeURIComponent(picked)}`);
  if ([...$('log-file').options].map((o) => o.value).join() !== data.files.join()) {
    $('log-file').replaceChildren(...data.files.map((f) => Object.assign(el('option', '', f), { value: f })));
    $('log-file').value = data.name;
  }
  const level = $('log-level').value;
  const view = $('log-view');
  const atEnd = view.scrollTop + view.clientHeight >= view.scrollHeight - 24;
  const lines = data.lines.map(logLine).filter((l) => !level || l.level === level);
  view.replaceChildren(...lines.map((l) => el('span', l.level === 'info' ? '' : `lv-${l.level}`, `${l.text}\n`)));
  if (!lines.length) view.textContent = 'No lines.';
  if (atEnd || !auto) view.scrollTop = view.scrollHeight;
}

const LOADERS = { overview: loadOverview, channels: loadChannels, restream: loadRestream, quality: loadQuality,
  videos: loadVideos, srt: loadSrt, logs: loadLogs, account: async () => {} };

function show(name) {
  current = name;
  for (const tab of TABS) {
    $(`tab-${tab}`).setAttribute('aria-selected', String(tab === name));
    $(`tab-${tab}`).tabIndex = tab === name ? 0 : -1;
    $(tab).hidden = tab !== name;
  }
  history.replaceState(null, '', `#${name}`);
  clearInterval(timer);
  const load = (auto) => LOADERS[name](auto).catch((err) => toast(err.message));
  load(false);
  if (REPEAT[name]) timer = setInterval(() => load(true), REPEAT[name]);
}

function showLogin() {
  clearInterval(timer);
  $('app').hidden = true;
  $('logout').hidden = true;
  $('login').hidden = false;
  $('password').focus();
}

function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  $('logout').hidden = false;
  const hash = location.hash.slice(1);
  show(TABS.includes(hash) ? hash : 'overview');
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const msg = $('login-msg');
  try {
    await post('login', { password: $('password').value });
    $('password').value = '';
    msg.textContent = '';
    showApp();
  } catch (err) {
    msg.dataset.kind = 'error';
    msg.textContent = err.message;
  }
});

$('logout').addEventListener('click', async () => {
  await post('logout').catch(() => {});
  showLogin();
});

for (const tab of TABS) $(`tab-${tab}`).addEventListener('click', () => show(tab));
document.querySelector('.tabs').addEventListener('keydown', (event) => {
  const i = TABS.indexOf(current);
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  const name = TABS[(next + TABS.length) % TABS.length];
  show(name);
  $(`tab-${name}`).focus();
});

$('add-channel').addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = $('new-channel').value.trim();
  if (await act(() => post('channels', { name }), `Channel ${name} added`)) {
    event.target.reset();
    loadChannels();
  }
});

$('add-level').addEventListener('click', () => $('ladder-rows').append(levelRow()));
$('ladder-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const levels = [...$('ladder-rows').children].map((tr) => tr.read());
  const video = { codec: $('codec').value, preset: $('preset').value };
  if (await act(() => post('ladder', { levels, video }), 'Quality saved. It applies to the next stream.')) {
    loadQuality();
  }
});

$('upload-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if ($('file').files[0]) upload($('file').files[0]);
});

$('srt-show').addEventListener('click', () => {
  const open = $('srt-pass').type === 'password';
  $('srt-pass').type = open ? 'text' : 'password';
  $('srt-show').textContent = open ? 'Hide' : 'Show';
});
$('srt-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = { port: $('srt-port').value, passphrase: $('srt-pass').value, latencyMs: $('srt-latency').value,
    channel: $('srt-channel').value };
  if (await act(() => post('srt', body), 'SRT saved. The listener restarted.')) loadSrt();
});

$('log-file').addEventListener('change', () => loadLogs(false));
$('log-level').addEventListener('change', () => loadLogs(false));
$('log-refresh').addEventListener('click', () => loadLogs(false));

$('password-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if ($('pw-next').value !== $('pw-again').value) return toast('The new passwords are not the same');
  const body = { current: $('pw-current').value, next: $('pw-next').value };
  if (await act(() => post('password', body), 'Password changed')) event.target.reset();
});

api('session').then(showApp).catch(() => $('app').hidden && showLogin());
