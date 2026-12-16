import { ORIGIN } from '../config.js';
import { setupCamera } from './camera.js';
import { Obs } from './obs.js';
import { drawQR, larixLink } from './share.js';
import { $, ago, clock, el, icon, setIcon, toast } from './ui.js';

const HOST = new URL(ORIGIN).hostname;
const SECURE = location.protocol === 'https:';
const STATUS = { uploading: 'Uploading', converting: 'Converting', processing: 'Processing', ready: 'Ready',
  failed: 'Failed, try another file' };
const PROTO_HINT = {
  rtmps: 'RTMPS: encrypted, best on the internet.',
  rtmp: 'RTMP: simple and fast, not encrypted. Fine on your own Wi-Fi.',
  srt: 'SRT: handles weak Wi-Fi better and is encrypted with a passphrase.',
};

let key = '';
let me = null;
let timer = 0;
let shownVideos = '';
let shownChat = '';
const obs = new Obs();
const camera = setupCamera(() => key);

const store = (name, value) => {
  try {
    if (value === undefined) return sessionStorage.getItem(name) || '';
    if (value) sessionStorage.setItem(name, value);
    else sessionStorage.removeItem(name);
  } catch {}
  return '';
};

function say(id, text, kind = '') {
  $(id).textContent = text;
  $(id).dataset.kind = kind;
}

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${ORIGIN}/api/studio/${path}`, {
    method,
    cache: 'no-store',
    headers: { 'X-Stream-Key': key, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error('The server is not reachable. Check your internet and try again.');
  if (response.status === 403 && path === 'me') lock();
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The server answered ${response.status}. Try again.`);
  return data;
}

async function copy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast('Copy failed. Select the text and copy it by hand.');
  }
}

function lock() {
  key = '';
  store('4s-key', null);
  clearInterval(timer);
  camera.stop();
  obs.close();
  $('studio').hidden = true;
  $('unlock').hidden = false;
}

async function unlock(event) {
  event?.preventDefault();
  key = $('key').value.trim() || store('4s-key');
  if (!key) return;
  say('unlock-msg', 'Opening...');
  try {
    me = await api('me');
  } catch (err) {
    key = '';
    return say('unlock-msg', err.message, 'error');
  }
  store('4s-key', key);
  $('key').value = '';
  say('unlock-msg', '');
  $('unlock').hidden = true;
  $('studio').hidden = false;
  try {
    $('tour').hidden = localStorage.getItem('4s-tour') === 'done';
  } catch {
    $('tour').hidden = false;
  }
  setupChannel();
  render();
  if (location.hash === '#videos') showTab('videos');
  clearInterval(timer);
  timer = setInterval(refresh, 3000);
}

async function refresh() {
  if (document.hidden || !key) return;
  try {
    me = await api('me');
    render();
  } catch {}
}

function setupChannel() {
  $('channel-name').textContent = me.name;
  const watch = new URL(`watch.html?c=${encodeURIComponent(me.name)}`, location.href).href;
  $('watch-link').href = watch;
  $('watch-url').value = watch;
  drawQR($('watch-qr'), watch);
  drawQR($('larix-qr'), larixLink(HOST, key, me.srt.passphrase, me.srt.port));
  $('rec-auto').checked = me.record;
  shownVideos = '';
  shownChat = '';
  drawRestream();
  showProto();
}

function render() {
  const s = me.stream;
  $('live-state').textContent = me.live ? 'Live' : 'Offline';
  $('live-state').dataset.state = me.live ? 'live' : 'off';
  $('rec-state').hidden = !me.recording;
  $('rec-badge').hidden = !me.recording;
  $('viewer-line').textContent = me.live ? `${me.pages} watching` : '';
  $('t-state').textContent = me.live ? 'Live' : 'Offline';
  $('t-viewers').textContent = me.pages;
  $('t-picture').textContent = s?.height ? `${s.height}p ${Math.round(s.fps || 0)} fps` : '-';
  $('t-bitrate').textContent = s ? `${(s.kbps / 1000).toFixed(1)} Mbps` : '-';
  $('t-time').textContent = s ? clock(s.seconds) : '-';
  $('rec-start').disabled = !me.live || me.recording;
  $('rec-stop').disabled = !me.recording;
  drawVideos();
  drawChat();
  for (const d of me.restream) {
    const chip = document.querySelector(`[data-dest="${d.name}"]`);
    if (chip) setDestState(chip, d);
  }
}

function showTab(id) {
  for (const tab of document.querySelectorAll('[role="tab"]')) {
    const on = tab.getAttribute('aria-controls') === id;
    tab.setAttribute('aria-selected', String(on));
    $(tab.getAttribute('aria-controls')).hidden = !on;
  }
}

function showWay() {
  const way = document.querySelector('input[name="way"]:checked').value;
  for (const name of ['camera', 'obs', 'phone']) $(`way-${name}`).hidden = name !== way;
}

const proto = () => document.querySelector('input[name="proto"]:checked')?.value || 'rtmp';

function target() {
  const p = proto();
  if (p === 'rtmps') return { server: `rtmps://${HOST}:1936/live`, key };
  if (p === 'rtmp') return { server: `rtmp://${HOST}/live`, key };
  const { port, passphrase, latencyMs } = me.srt;
  return { server: `srt://${HOST}:${port}?mode=caller&latency=${latencyMs * 1000}`
    + `&passphrase=${encodeURIComponent(passphrase)}&pbkeylen=16`, key: '' };
}

function showProto() {
  const t = target();
  $('obs-server').value = t.server;
  $('obs-server').type = proto() === 'srt' ? 'password' : 'text';
  $('obs-key').value = t.key;
  $('obs-key').placeholder = t.key ? '' : 'Leave empty for SRT';
  $('proto-hint').textContent = PROTO_HINT[proto()]
    + (SECURE ? '' : ' RTMPS works when you open 4Stream on its https:// address.');
}

function setupProto() {
  const rtmps = document.querySelector('input[name="proto"][value="rtmps"]');
  rtmps.disabled = !SECURE;
  document.querySelector(`input[name="proto"][value="${SECURE ? 'rtmps' : 'rtmp'}"]`).checked = true;
  for (const input of document.querySelectorAll('input[name="proto"]')) input.addEventListener('change', showProto);
}

let obsTimer = 0;

function obsReady(on) {
  $('obs-start').disabled = !on;
  $('obs-stop').disabled = !on;
  $('obs-connect').textContent = on ? 'Reconnect' : 'Connect';
}

async function obsStatus() {
  try {
    const s = await obs.call('GetStreamStatus');
    const mb = (s.outputBytes / 1e6).toFixed(1);
    say('obs-msg', s.outputActive ? `OBS is streaming · ${clock(s.outputDuration / 1000)} · ${mb} MB sent`
      : 'OBS is connected and ready. Press Start streaming.', s.outputActive ? 'ok' : '');
  } catch {}
}

async function obsConnect(event) {
  event.preventDefault();
  say('obs-msg', 'Connecting to OBS...');
  try {
    await obs.connect(Number($('obs-port').value) || 4455, $('obs-pass').value);
    const v = await obs.call('GetVersion');
    say('obs-msg', `Connected to OBS ${v.obsVersion}. Press Start streaming.`, 'ok');
    obsReady(true);
    clearInterval(obsTimer);
    obsTimer = setInterval(obsStatus, 2000);
  } catch (err) {
    say('obs-msg', err.message, 'error');
  }
}

async function obsStart() {
  try {
    const t = target();
    await obs.call('SetStreamServiceSettings', { streamServiceType: 'rtmp_custom',
      streamServiceSettings: { server: t.server, key: t.key, use_auth: false } });
    await obs.call('StartStream');
    say('obs-msg', 'OBS is starting the stream. You are live in a few seconds.', 'ok');
  } catch (err) {
    say('obs-msg', `OBS did not start: ${err.message}. Check that a scene has a source, then try again.`, 'error');
  }
}

async function obsStop() {
  try {
    await obs.call('StopStream');
    say('obs-msg', 'OBS stopped streaming.', 'ok');
  } catch (err) {
    say('obs-msg', `OBS says: ${err.message}`, 'error');
  }
}

obs.addEventListener('close', () => {
  clearInterval(obsTimer);
  obsReady(false);
  say('obs-msg', 'OBS closed the connection. Open OBS and press Connect again.', 'error');
});

async function setRecording(on) {
  say('rec-msg', on ? 'Starting...' : 'Stopping...');
  try {
    await api('recording', { method: 'POST', body: { on } });
    say('rec-msg', on ? 'Recording. Viewers see a REC mark.' : 'Stopped. The video shows up in Videos soon.', 'ok');
    refresh();
  } catch (err) {
    say('rec-msg', err.message, 'error');
  }
}

function videoRow(v) {
  const li = el('li');
  const text = el('div', 'grow');
  const state = v.status === 'uploading' ? `Uploading ${v.progress}%` : STATUS[v.status] || v.status;
  text.append(el('strong', '', v.title), el('span', 'muted', ` · ${state} · ${ago(v.createdAt)}`));
  const actions = el('div', 'actions');
  if (v.status === 'ready') {
    const watch = el('a', 'btn btn-ghost');
    watch.href = `watch.html?v=vod-${encodeURIComponent(v.id)}`;
    watch.append(icon('circle-play'), 'Watch');
    actions.append(watch);
  }
  if (v.status !== 'uploading') {
    actions.append(button('Rename', 'settings-2', async () => {
      const title = prompt('New name for this video', v.title);
      if (!title) return;
      try {
        await api('videos/rename', { method: 'POST', body: { id: v.id, title } });
        toast('Renamed');
        refresh();
      } catch (err) {
        toast(err.message);
      }
    }), button('Delete', 'trash-2', async () => {
      if (!confirm(`Delete "${v.title}"? This cannot be undone.`)) return;
      try {
        await api('videos/delete', { method: 'POST', body: { id: v.id } });
        toast('Deleted');
        refresh();
      } catch (err) {
        toast(err.message);
      }
    }, 'btn-danger'));
  }
  li.append(text, actions);
  return li;
}

function button(text, name, onClick, extra = '') {
  const b = el('button', `btn btn-ghost ${extra}`.trim());
  b.type = 'button';
  b.append(icon(name), text);
  b.addEventListener('click', onClick);
  return b;
}

function drawVideos() {
  const sig = JSON.stringify(me.videos.map((v) => [v.id, v.title, v.status, v.progress]));
  if (sig === shownVideos) return;
  shownVideos = sig;
  const list = me.videos.length ? me.videos.map(videoRow)
    : [el('li', 'muted', 'No videos yet. Go live with recording on, or upload a file above.')];
  $('video-list').replaceChildren(...list);
}

function upload(event) {
  event.preventDefault();
  const file = $('upload-file').files[0];
  if (!file) return;
  if (file.size > 2e9) return say('upload-msg', 'This file is over 2 GB. Pick a shorter or smaller video.', 'error');
  const xhr = new XMLHttpRequest();
  const bar = $('upload-bar');
  xhr.open('POST', `${ORIGIN}/api/studio/upload?name=${encodeURIComponent(file.name)}`);
  xhr.setRequestHeader('X-Stream-Key', key);
  xhr.upload.onprogress = (e) => {
    bar.firstElementChild.style.width = `${Math.round((100 * e.loaded) / e.total)}%`;
    say('upload-msg', `Uploading ${Math.round((100 * e.loaded) / e.total)}%. Keep this tab open.`);
  };
  xhr.onload = () => {
    $('upload-send').disabled = false;
    bar.hidden = true;
    let data = {};
    try {
      data = JSON.parse(xhr.responseText || '{}');
    } catch {}
    if (xhr.status === 200) {
      say('upload-msg', 'Uploaded. It is converting now and plays in a few minutes.', 'ok');
      $('upload-file').value = '';
    } else {
      say('upload-msg', data.error || `Upload failed (${xhr.status}). Try again.`, 'error');
    }
    refresh();
  };
  xhr.onerror = () => {
    $('upload-send').disabled = false;
    bar.hidden = true;
    say('upload-msg', 'The connection broke during the upload. Check your internet and try again.', 'error');
  };
  $('upload-send').disabled = true;
  bar.hidden = false;
  bar.firstElementChild.style.width = '0%';
  xhr.send(file);
}

function chatRow(m) {
  const li = el('li');
  const at = new Date(m.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const text = el('div', 'grow');
  text.append(el('strong', '', m.owner ? `${m.name} (you)` : m.name), el('span', '', ` ${m.text}`),
    el('time', 'muted', ` ${at}`));
  const actions = el('div', 'actions');
  const act = async (path, done) => {
    try {
      const r = await api(path, { method: 'POST', body: { id: m.id } });
      say('mod-msg', done(r), 'ok');
      refresh();
    } catch (err) {
      say('mod-msg', err.message, 'error');
    }
  };
  actions.append(button('Delete', 'trash-2', () => act('chat/delete', () => 'Message deleted.')));
  if (!m.owner) {
    actions.append(button('Mute 10 min', 'volume-x', () => act('chat/mute',
      (r) => `${r.name} is muted for ${r.minutes} minutes.`), 'btn-danger'));
  }
  li.append(text, actions);
  return li;
}

function drawChat() {
  const sig = me.chat.map((m) => m.id).join();
  if (sig === shownChat) return;
  shownChat = sig;
  const list = me.chat.length ? [...me.chat].reverse().map(chatRow)
    : [el('li', 'muted', 'No messages yet. They show up here when viewers chat.')];
  $('mod-list').replaceChildren(...list);
}

async function ownerChat(event) {
  event.preventDefault();
  const text = $('owner-text').value.trim();
  if (!text) return;
  try {
    await api('chat', { method: 'POST', body: { text } });
    $('owner-text').value = '';
    say('mod-msg', '');
    refresh();
  } catch (err) {
    say('mod-msg', err.message, 'error');
  }
}

function setDestState(chip, d) {
  const label = { running: 'Sending', retrying: 'Retrying', idle: d.enabled ? 'Starts when you go live' : 'Off' };
  chip.textContent = label[d.state];
  chip.dataset.state = d.state === 'running' ? 'live' : 'off';
}

function destForm(d) {
  const form = el('form', 'panel dest');
  const head = el('div', 'panel-head');
  const chip = el('span', 'status');
  chip.dataset.dest = d.name;
  setDestState(chip, d);
  head.append(el('h3', '', d.name), chip);
  const id = `dest-${d.name.toLowerCase()}`;
  const field = el('div', 'field');
  const label = el('label', '', 'Stream key');
  label.htmlFor = id;
  const input = el('input');
  Object.assign(input, { id, type: 'password', autocomplete: 'off' });
  input.placeholder = d.hasKey ? 'Saved. Paste a new key to replace it.' : `Paste the key from ${d.name}`;
  field.append(label, input);
  const sw = el('label', 'switch');
  const on = el('input');
  Object.assign(on, { type: 'checkbox', checked: d.enabled });
  on.setAttribute('role', 'switch');
  sw.append(on, 'Send my live here');
  const save = el('button', 'btn btn-gold', 'Save');
  save.type = 'submit';
  const actions = el('div', 'actions');
  actions.append(sw, save);
  const msg = el('p', 'msg');
  msg.setAttribute('role', 'status');
  form.append(head, field, actions, msg);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await api('restream', { method: 'POST', body: { platform: d.name, key: input.value, enabled: on.checked } });
      input.value = '';
      input.placeholder = 'Saved. Paste a new key to replace it.';
      msg.textContent = on.checked ? `Saved. ${d.name} gets your live from the next few seconds.` : 'Saved. Off.';
      msg.dataset.kind = 'ok';
    } catch (err) {
      msg.textContent = err.message;
      msg.dataset.kind = 'error';
    }
  });
  return form;
}

function drawRestream() {
  $('dest-list').replaceChildren(...me.restream.map(destForm));
}

$('unlock-form').addEventListener('submit', unlock);
$('show-key').addEventListener('click', () => {
  const show = $('key').type === 'password';
  $('key').type = show ? 'text' : 'password';
  setIcon($('show-key'), show ? 'eye-off' : 'eye');
  $('show-key').setAttribute('aria-pressed', String(show));
  $('show-key').setAttribute('aria-label', show ? 'Hide key' : 'Show key');
});
$('lock').addEventListener('click', lock);
$('tour-done').addEventListener('click', () => {
  $('tour').hidden = true;
  try {
    localStorage.setItem('4s-tour', 'done');
  } catch {}
});
for (const tab of document.querySelectorAll('[role="tab"]')) {
  tab.addEventListener('click', () => showTab(tab.getAttribute('aria-controls')));
}
for (const input of document.querySelectorAll('input[name="way"]')) input.addEventListener('change', showWay);
setupProto();
$('obs-form').addEventListener('submit', obsConnect);
$('obs-start').addEventListener('click', obsStart);
$('obs-stop').addEventListener('click', obsStop);
$('copy-server').addEventListener('click', () => copy($('obs-server').value, 'Server'));
$('copy-key').addEventListener('click', () => copy($('obs-key').value, 'Stream key'));
$('copy-watch').addEventListener('click', () => copy($('watch-url').value, 'Link'));
$('rec-auto').addEventListener('change', async () => {
  try {
    await api('record', { method: 'POST', body: { on: $('rec-auto').checked } });
    say('rec-msg', $('rec-auto').checked ? 'Every live will be recorded.' : 'Lives are not recorded unless you press'
      + ' Start recording.', 'ok');
  } catch (err) {
    say('rec-msg', err.message, 'error');
  }
});
$('rec-start').addEventListener('click', () => setRecording(true));
$('rec-stop').addEventListener('click', () => setRecording(false));
$('upload-form').addEventListener('submit', upload);
$('owner-chat').addEventListener('submit', ownerChat);
document.addEventListener('visibilitychange', refresh);
if (store('4s-key')) addEventListener('load', () => unlock());
