import { Player } from './player.js';
import { RtmpPlayer } from './rtmp-player.js';
import { MSE } from './mse.js';
import { Abr } from './abr.js';
import { drawChart, chartIndex } from './chart.js';
import { ORIGIN, VOD_MEDIA } from '../config.js';
import { guard } from './health.js';
import { setupControls } from './controls.js';
import { startChat } from './chat.js';
import { copy, setupShare } from './share.js';
import { resumePos, track } from './history.js';
import { $, ago, clock, getJson, item, kindOf, vodCard, vodTitle } from './ui.js';

const params = new URLSearchParams(location.search);
const channel = params.get('c');
const vod = params.get('v') || 'vod-sample';
const startAt = Number(params.get('t') || 0);
const video = $('video');
const status = $('status');
const proto = params.get('p');
const rtmp = proto === 'rtmp';
const host = new URL(ORIGIN).hostname;
const rtmpUrl = channel ? `rtmp://${host}/live/${channel}` : `rtmp://${host}/vod/${vod.replace(/^vod-/, '')}.mp4`;
const player = rtmp ? new RtmpPlayer(video, `${ORIGIN.replace(/^http/, 'ws')}/api/rtmp`) : new Player(video);
const abr = new Abr();
const controls = setupControls(video, Boolean(channel));
let title = channel ? `Channel ${channel}` : vod.replace(/^vod-/, '');

const dash = Boolean(channel) && proto === 'dash';
const format = rtmp ? 'RTMP' : dash ? 'DASH' : 'HLS';
const path = dash ? `/dash/${channel}/manifest.mpd` : `/hls/${channel || vod}/master.m3u8`;
const mediaBase = channel ? ORIGIN : VOD_MEDIA;
$('title').textContent = title;
document.title = `4Stream · ${title}`;
setupShare(rtmpUrl);
$('netsim').parentElement.hidden = rtmp;

const protocols = [
  ['HLS', '', 'HLS: works on every phone and browser. Picks the best quality for your connection.'],
  ...(channel ? [['DASH', 'dash', 'DASH: the open standard version of HLS. Same video, different player.']] : []),
  ['RTMP', 'rtmp', 'RTMP: the lowest delay, about 1 second. One quality, no automatic switching.'],
];
$('mode').replaceChildren(...protocols.map(([text, value, hint]) => {
  const link = document.createElement('a');
  const query = new URLSearchParams(channel ? { c: channel } : { v: vod });
  if (value) query.set('p', value);
  link.className = 'chip';
  link.href = `?${query}`;
  link.textContent = text;
  link.title = hint;
  link.setAttribute('aria-label', hint);
  if (text === format) link.setAttribute('aria-current', 'page');
  return link;
}));
$('mode-hint').textContent = protocols.find(([text]) => text === format)[2];

async function openSrt() {
  const stats = await getJson('/api/stats').catch(() => null);
  const port = stats?.streams.find((x) => x.name === channel)?.srtPort;
  $('srt-url').value = port ? `srt://${host}:${port}` : '';
  $('srt-note').textContent = port ? 'Browsers cannot play SRT. Open this link in VLC or ffplay.'
    : `SRT opens when channel ${channel} is live. Try again once the stream starts.`;
  $('copy-srt').disabled = !port;
  $('srt-dialog').showModal();
}

if (channel) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.textContent = 'SRT';
  button.title = 'SRT: about 1 second behind. Plays in VLC or ffplay, not in the browser.';
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', openSrt);
  $('mode').append(button);
  $('copy-srt').addEventListener('click', () => copy($('srt-url').value, 'SRT link'));
}

function setStatus(state, text) {
  status.dataset.state = state;
  status.textContent = text;
}

let retry = 0;
const LOST = 'Connection lost. Playback starts again by itself when the network is back.';
function offline() {
  setStatus('off', 'Offline');
  if (!navigator.onLine) controls.notice(LOST);
  else controls.notice(`Channel ${channel} is not live yet. It will start here by itself when the stream begins.`);
  clearTimeout(retry);
  retry = setTimeout(start, 15000);
}

addEventListener('offline', () => controls.notice(LOST));
addEventListener('online', () => {
  controls.notice(null);
  if (status.dataset.state === 'off') start();
});

async function tryLoad(base) {
  try {
    await player.load(rtmp ? rtmpUrl : base + path, { live: Boolean(channel) });
    return true;
  } catch (err) {
    return err.message === 'codec' ? 'codec' : false;
  }
}

function cannotPlay() {
  controls.loading(false);
  setStatus('off', 'Cannot play');
  controls.notice('This browser cannot play the video format of this stream (H.265 or AV1). '
    + 'Try another browser, or ask the admin to switch Quality back to H.264.');
}

const whenDuration = () => new Promise((resolve) => {
  if (video.duration) resolve(video.duration);
  else video.addEventListener('loadedmetadata', () => resolve(video.duration), { once: true });
});

async function askResume() {
  const dur = await whenDuration();
  const pos = startAt ? 0 : resumePos(vod, dur);
  track(video, vod, title);
  if (!pos) return;
  if (performance.getEntriesByType?.('navigation')[0]?.type === 'reload') {
    video.currentTime = pos;
    return;
  }
  $('resume-title').textContent = `Resume from ${clock(pos)}?`;
  $('resume').showModal();
  $('resume').addEventListener('close', () => {
    if ($('resume').returnValue === 'resume') video.currentTime = pos;
  }, { once: true });
}

let first = true;
async function start() {
  clearTimeout(retry);
  if ((dash || rtmp) && !MSE) {
    controls.notice('This browser has no Media Source Extensions, so it can only play HLS.');
    return;
  }
  const at = channel ? 0 : video.currentTime || startAt;
  setStatus('load', 'Loading');
  controls.notice(null);
  controls.loading(true);
  const bases = rtmp || player.query || mediaBase === ORIGIN ? [ORIGIN] : [mediaBase, ORIGIN];
  for (const base of bases) {
    const result = await tryLoad(base);
    if (result === 'codec') return cannotPlay();
    if (!result) continue;
    if (channel) return;
    setStatus('vod', 'On demand');
    if (at) video.currentTime = at;
    video.play().catch(() => {});
    if (first) askResume();
    first = false;
    return;
  }
  controls.loading(false);
  if (channel) offline();
  else controls.notice('Could not load this video.');
}

player.addEventListener('live', () => {
  setStatus('live', `Live · ${format}`);
  controls.notice(null);
});
player.addEventListener('offline', offline);
video.addEventListener('ended', () => channel && offline());

const mbps = (bps) => `${(bps / 1e6).toFixed(2)} Mbps`;
const name = (i) => {
  const level = player.levels[i];
  if (!level) return '-';
  return level.tier ? `${level.tier}p` : 'source';
};

const chip = (text, value, pick) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.textContent = text;
  button.dataset.value = value;
  button.addEventListener('click', () => pick(value));
  return button;
};
const press = (box, value) => {
  for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.value === String(value)));
};

const quality = $('quality');
const markLevel = () => {
  press(quality, player.auto ? -1 : player.want);
  const auto = quality.querySelector('[data-value="-1"]');
  if (auto) auto.textContent = player.auto ? `Auto (${name(player.level)})` : 'Auto';
  $('q-label').textContent = player.auto ? `Auto ${name(player.level)}` : name(player.want);
};
const pickLevel = (value) => {
  player.setLevel(value);
  markLevel();
};
player.addEventListener('levels', () => {
  const tiers = new Set();
  const list = [];
  player.levels.forEach((l, i) => {
    if (!l.tier || tiers.has(l.tier)) return;
    tiers.add(l.tier);
    list.push(chip(`${l.tier}p`, i, pickLevel));
  });
  const show = list.length > 1;
  quality.replaceChildren(...(show ? [chip('Auto', -1, pickLevel), ...list] : []));
  $('quality-btn').parentElement.hidden = !show;
  markLevel();
});
player.addEventListener('level', markLevel);

const log = $('log');
const notes = [];
function addLog(text) {
  const entry = document.createElement('li');
  entry.textContent = `${new Date().toLocaleTimeString('en-GB')}  ${text}`;
  log.prepend(entry);
  while (log.children.length > 50) log.lastChild.remove();
  notes.push(text);
}

const netsim = $('netsim');
const pickNet = (value) => {
  const restart = mediaBase !== ORIGIN && Boolean(value) !== Boolean(player.query);
  player.query = value ? `netsim=${value}` : '';
  press(netsim, value);
  $('netsim-hint').textContent = nets.find((n) => n[1] === value)[2];
  addLog(`network ${value || 'off'}`);
  if (restart) start();
};
const nets = [
  ['Real network', '', 'No limit. Quality follows your real connection.'],
  ['Weak', '500k', 'Limits video to 0.5 Mbps, like a poor mobile signal. Quality drops to 240p or 144p.'],
  ['Medium', '3m', 'Limits video to 3 Mbps. Quality settles around 720p or 480p.'],
  ['Strong', '25m', 'Allows up to 25 Mbps. Quality climbs to the best level this video has.'],
];
netsim.replaceChildren(...nets.map(([text, value, hint]) => {
  const button = chip(text, value, pickNet);
  button.title = hint;
  return button;
}));
press(netsim, '');
$('netsim-hint').textContent = nets[0][2];

let playing = false;
let stalls = 0;
let sample = 0;
video.addEventListener('playing', () => {
  playing = true;
});
video.addEventListener('waiting', () => playing && !video.seeking && stalls++);

player.addEventListener('segment', (event) => {
  const { bytes, seconds, duration, bandwidth } = event.detail;
  abr.sample(bytes, seconds, duration);
  sample = bandwidth;
});
player.abandon = (bytes, total, seconds, duration) =>
  player.auto && player.level < player.levels.length - 1 && abr.abandon(bytes, total, seconds, player.ahead(), duration);
player.chooseLevel = () => {
  const live = player.playlist?.live;
  const [low, upAt] = live ? [0.5, player.delay - 2] : [2, 0];
  const next = abr.choose(player.levels, player.level, player.ahead(), playing, low, upAt);
  if (next !== player.level) addLog(`${name(player.level)} -> ${name(next)}: ${abr.reason}`);
  return next;
};

const metrics = [
  ['Resolution', () => `${video.videoWidth}x${video.videoHeight}`],
  ['Level', (r) => `${r.level} · ${mbps(r.bitrate)}`],
  ['Estimate', (r) => mbps(r.estimate)],
  ['Last sample', () => mbps(sample)],
  ['Buffer', (r) => `${r.buffer.toFixed(1)} s`],
  ['Latency', () => (player.latency() === null ? '-' : `${player.latency().toFixed(1)} s`)],
  ['Dropped frames', () => video.getVideoPlaybackQuality?.().droppedVideoFrames ?? '-'],
  ['Stalls', (r) => r.stalls],
];
const cells = metrics.map(([label]) => {
  const box = document.createElement('div');
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = label;
  box.append(dt, dd);
  $('metrics').append(box);
  return dd;
});

const rows = [];
const chart = $('chart');
let hover = -1;
function draw() {
  const points = rows.slice(-120);
  drawChart(chart, points, hover);
  const p = points[hover];
  $('readout').textContent = p
    ? `${p.t} s · Estimate ${mbps(p.estimate)} · ${p.level} ${mbps(p.bitrate)} · Buffer ${p.buffer.toFixed(1)} s`
    : '';
}
chart.addEventListener('pointermove', (event) => {
  hover = chartIndex(chart, event.clientX, Math.min(rows.length, 120));
  draw();
});
chart.addEventListener('pointerleave', () => {
  hover = -1;
  draw();
});

const began = performance.now();
setInterval(() => {
  const row = {
    t: Math.round((performance.now() - began) / 1000),
    netsim: player.query.replace('netsim=', '') || 'off',
    estimate: abr.estimate,
    level: name(player.level),
    bitrate: player.levels[player.level]?.bandwidth || 0,
    buffer: player.ahead(),
    stalls,
    note: notes.splice(0).join('; '),
  };
  rows.push(row);
  if (rows.length > 3600) rows.shift();
  metrics.forEach(([, get], i) => {
    cells[i].textContent = get(row);
  });
  $('key-estimate').textContent = mbps(row.estimate);
  $('key-bitrate').textContent = mbps(row.bitrate);
  $('key-buffer').textContent = `${row.buffer.toFixed(1)} s`;
  draw();
}, 1000);

$('csv').addEventListener('click', () => {
  const head = 'time_s,netsim,estimate_mbps,level,level_mbps,buffer_s,stalls,note';
  const lines = rows.map((r) => [r.t, r.netsim, (r.estimate / 1e6).toFixed(3), r.level,
    (r.bitrate / 1e6).toFixed(3), r.buffer.toFixed(1), r.stalls, `"${r.note}"`].join(','));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([[head, ...lines].join('\n')], { type: 'text/csv' }));
  link.download = `4stream-${channel || vod}.csv`;
  link.click();
});

for (const button of document.querySelectorAll('.panel-switch .chip')) {
  button.addEventListener('click', () => {
    $('main').dataset.panel = button.dataset.panel;
    for (const b of button.parentElement.children) b.setAttribute('aria-pressed', String(b === button));
  });
}

const viewerId = Math.random().toString(36).slice(2);
const ping = () => {
  if (!channel || video.paused) return;
  navigator.sendBeacon(`${ORIGIN}/api/beacon`, JSON.stringify({ ch: channel, id: viewerId }));
};
video.addEventListener('playing', ping, { once: true });
setInterval(ping, 10000);

async function showChannel() {
  const stats = await getJson('/api/stats').catch(() => null);
  const s = stats?.streams.find((x) => x.name === channel);
  $('meta').textContent = s ? `${s.width}x${s.height} · ${s.fps} fps · live for ${clock(s.timeMs / 1000)}` : '';
}

async function showVideo() {
  const list = (await getJson('/api/vod').catch(() => [])).filter((v) => v.status === 'ready');
  const me = list.find((v) => `vod-${v.id}` === vod);
  if (me) {
    title = vodTitle(me);
    $('title').textContent = title;
    document.title = `4Stream · ${title}`;
    $('meta').textContent = `${kindOf(me)} · ${ago(me.createdAt)} · ` +
      clock(me.duration);
  }
  const next = list.filter((v) => v !== me).slice(0, 8);
  $('next').hidden = next.length === 0;
  $('side').hidden = next.length === 0;
  $('switch-side').parentElement.hidden = next.length === 0;
  $('switch-side').textContent = 'Up next';
  if (!next.length) $('main').dataset.panel = 'stats';
  $('upnext').replaceChildren(...next.map((v) => item(vodCard(v))));
}

guard(() => {
  if (channel) {
    $('viewers').hidden = false;
    startChat(channel, {
      onViewers: (n) => ($('viewers-n').textContent = n),
      onState: (live) => live && status.dataset.state === 'off' && start(),
      onRec: (on) => ($('rec').hidden = !on),
    });
    showChannel();
    setInterval(showChannel, 10000);
    start();
  } else {
    showVideo().then(start);
  }
});
