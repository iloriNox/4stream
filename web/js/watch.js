import { Player } from './player.js';
import { MEDIA } from '../config.js';

const params = new URLSearchParams(location.search);
const channel = params.get('c');
const vod = params.get('v') || 'vod-sample';
const startAt = Number(params.get('t') || 0);
const video = document.getElementById('video');
const status = document.getElementById('status');
const stats = document.getElementById('stats');
const player = new Player(video);

const url = channel ? `${MEDIA}/hls/live/${channel}/index.m3u8` : `${MEDIA}/hls/${vod}/index.m3u8`;
document.getElementById('title').textContent = channel ? `Channel ${channel}` : `Video ${vod}`;
document.title = `StreamHub · ${channel || vod}`;

function offline() {
  status.textContent = `Channel "${channel}" is offline. Checking again in 5 s.`;
  status.dataset.state = 'off';
  setTimeout(start, 5000);
}

async function start() {
  status.textContent = 'Loading...';
  status.dataset.state = 'load';
  try {
    await player.load(url, { live: Boolean(channel) });
    if (!channel) {
      status.textContent = 'On demand (HLS fMP4)';
      status.dataset.state = 'vod';
      if (startAt) video.currentTime = startAt;
      video.play().catch(() => {});
    }
  } catch {
    if (channel) offline();
    else status.textContent = 'Could not load the video.';
  }
}

player.addEventListener('live', () => {
  status.textContent = 'Live';
  status.dataset.state = 'live';
});
player.addEventListener('offline', offline);
video.addEventListener('ended', () => channel && offline());

let stalls = 0;
video.addEventListener('waiting', () => video.currentTime > 0 && !video.seeking && stalls++);

setInterval(() => {
  const mbps = (player.bandwidth / 1e6).toFixed(2);
  const buffer = player.buffer ? player.ahead().toFixed(1) : '0.0';
  const dropped = video.getVideoPlaybackQuality().droppedVideoFrames;
  stats.textContent = `Bandwidth ${mbps} Mbps · Buffer ${buffer} s · Dropped frames ${dropped} · Stalls ${stalls}`;
}, 1000);

const viewerId = Math.random().toString(36).slice(2);
const ping = () => {
  if (!channel || video.paused) return;
  navigator.sendBeacon(`${MEDIA}/api/beacon`, JSON.stringify({ ch: channel, id: viewerId }));
};
video.addEventListener('playing', ping, { once: true });
setInterval(ping, 10000);

document.getElementById('unmute').addEventListener('click', () => {
  video.muted = !video.muted;
  document.getElementById('unmute').textContent = video.muted ? 'Unmute' : 'Mute';
});

start();
