import { Player } from './player.js';
import { Abr } from './abr.js';
import { drawChart, chartIndex } from './chart.js';
import { MEDIA, ORIGIN } from '../config.js';
import { guard } from './health.js';

const params = new URLSearchParams(location.search);
const channel = params.get('c');
const vod = params.get('v') || 'vod-sample';
const startAt = Number(params.get('t') || 0);
const $ = (id) => document.getElementById(id);
const video = $('video');
const status = $('status');
const player = new Player(video);
const abr = new Abr();

const dash = Boolean(channel) && params.get('p') === 'dash';
const format = dash ? 'DASH' : 'HLS';
const path = dash ? `/dash/${channel}/manifest.mpd` : `/hls/${channel || vod}/master.m3u8`;
$('title').textContent = channel ? `Channel ${channel}` : `Video ${vod}`;
document.title = `StreamHub · ${channel || vod}`;

if (channel) {
  const other = new URLSearchParams({ c: channel });
  if (!dash) other.set('p', 'dash');
  $('mode').href = `?${other}`;
  $('mode').textContent = `Switch to ${dash ? 'HLS' : 'DASH'}`;
  $('mode').hidden = false;
}

function offline() {
  status.textContent = `Channel "${channel}" is offline. Checking again in 5 s.`;
  status.dataset.state = 'off';
  setTimeout(start, 5000);
}

async function tryLoad(base) {
  try {
    await player.load(base + path, { live: Boolean(channel) });
    return true;
  } catch {
    return false;
  }
}

async function start() {
  if (dash && !window.MediaSource) {
    status.textContent = 'This browser has no Media Source Extensions, so it can only play HLS.';
    return;
  }
  const at = channel ? 0 : video.currentTime || startAt;
  status.textContent = 'Loading...';
  status.dataset.state = 'load';
  const bases = player.query || MEDIA === ORIGIN ? [ORIGIN] : [MEDIA, ORIGIN];
  for (const base of bases) {
    if (!(await tryLoad(base))) continue;
    if (channel) return;
    status.textContent = 'On demand (HLS fMP4)';
    status.dataset.state = 'vod';
    if (at) video.currentTime = at;
    video.play().catch(() => {});
    return;
  }
  if (channel) offline();
  else status.textContent = 'Could not load the video.';
}

player.addEventListener('live', () => {
  status.textContent = `Live (${format})`;
  status.dataset.state = 'live';
});
player.addEventListener('offline', offline);
video.addEventListener('ended', () => channel && offline());

const mbps = (bps) => `${(bps / 1e6).toFixed(2)} Mbps`;
const name = (i) => {
  const level = player.levels[i];
  if (!level) return '-';
  return level.height ? `${level.height}p` : 'source';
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
const markLevel = () => press(quality, player.auto ? -1 : player.want);
const pickLevel = (value) => {
  player.setLevel(value);
  markLevel();
};
player.addEventListener('levels', () => {
  const list = player.levels.length > 1 ? player.levels.map((l, i) => chip(`${l.height}p`, i, pickLevel)) : [];
  quality.replaceChildren(...(list.length ? [chip('Auto', -1, pickLevel), ...list] : []));
  markLevel();
});
player.addEventListener('level', () => {
  const auto = quality.querySelector('[data-value="-1"]');
  if (auto) auto.textContent = `Auto (${name(player.level)})`;
  markLevel();
});

const log = $('log');
const notes = [];
function addLog(text) {
  const item = document.createElement('li');
  item.textContent = `${new Date().toLocaleTimeString('en-GB')}  ${text}`;
  log.prepend(item);
  while (log.children.length > 50) log.lastChild.remove();
  notes.push(text);
}

const netsim = $('netsim');
const pickNet = (value) => {
  const restart = MEDIA !== ORIGIN && Boolean(value) !== Boolean(player.query);
  player.query = value ? `netsim=${value}` : '';
  press(netsim, value);
  addLog(`network ${value || 'off'}`);
  if (restart) start();
};
const nets = [['Off', ''], ['400 kbps', '400k'], ['1.5 Mbps', '1500k'], ['3 Mbps', '3m']];
netsim.replaceChildren(...nets.map(([text, value]) => chip(text, value, pickNet)));
press(netsim, '');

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
player.abandon = (bytes, total, seconds) =>
  player.auto && player.level < player.levels.length - 1 && abr.abandon(bytes, total, seconds, player.ahead());
player.chooseLevel = () => {
  const next = abr.choose(player.levels, player.level, player.ahead(), playing);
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
  ['Dropped frames', () => video.getVideoPlaybackQuality().droppedVideoFrames],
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
  link.download = `streamhub-${channel || vod}.csv`;
  link.click();
});

const viewerId = Math.random().toString(36).slice(2);
const ping = () => {
  if (!channel || video.paused) return;
  navigator.sendBeacon(`${ORIGIN}/api/beacon`, JSON.stringify({ ch: channel, id: viewerId }));
};
video.addEventListener('playing', ping, { once: true });
setInterval(ping, 10000);

$('unmute').addEventListener('click', () => {
  video.muted = !video.muted;
  $('unmute').textContent = video.muted ? 'Unmute' : 'Mute';
});

guard(start);
