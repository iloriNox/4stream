const fs = require('node:fs');
const events = require('./events.js');

const tag = (xml, name) => (xml.match(new RegExp(`<${name}>([^<]*)</${name}>`)) || [])[1];
const beacons = new Map();
let host = {};
let last = null;

async function getStreams() {
  const xml = await (await fetch('http://127.0.0.1/stat')).text();
  const live = (xml.match(/<application>\s*<name>live<\/name>[\s\S]*?<\/application>/) || [''])[0];
  return [...live.matchAll(/<stream>([\s\S]*?)<\/stream>/g)].map(([, s]) => ({
    name: tag(s, 'name'),
    timeMs: Number(tag(s, 'time')),
    bwIn: Number(tag(s, 'bw_in')),
    clients: Number(tag(s, 'nclients')),
    width: Number(tag(s, 'width')),
    height: Number(tag(s, 'height')),
    fps: Number(tag(s, 'frame_rate')),
    codec: tag(s, 'codec'),
    viewers: countViewers(tag(s, 'name')),
    watching: events.count(tag(s, 'name')),
    ready: fs.existsSync(`/srv/streamhub/hls/${tag(s, 'name')}/master.m3u8`),
  }));
}

async function getStats() {
  return { at: Date.now(), host, streams: await getStreams() };
}

function beacon(text) {
  const { ch, id } = JSON.parse(text);
  if (typeof ch === 'string' && typeof id === 'string') beacons.set(id, { ch, at: Date.now() });
}

function countViewers(ch) {
  let n = 0;
  for (const b of beacons.values()) if (b.ch === ch && Date.now() - b.at < 20000) n++;
  return n;
}

function sample() {
  const cpu = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
  const idle = cpu[3] + cpu[4];
  const total = cpu.reduce((a, b) => a + b, 0);
  const mem = Object.fromEntries(fs.readFileSync('/proc/meminfo', 'utf8').split('\n')
    .map((line) => line.split(/:\s+/)).map(([k, v]) => [k, parseInt(v, 10) * 1024]));
  let rx = 0;
  let tx = 0;
  for (const line of fs.readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2)) {
    const [name, data] = line.trim().split(/:\s*/);
    if (!data || name === 'lo') continue;
    const f = data.split(/\s+/).map(Number);
    rx += f[0];
    tx += f[8];
  }
  const disk = fs.statfsSync('/srv/streamhub');
  const now = { at: Date.now(), idle, total, rx, tx };
  if (last) {
    const sec = (now.at - last.at) / 1000;
    host = {
      cpu: Number((100 * (1 - (idle - last.idle) / (total - last.total))).toFixed(1)),
      memUsed: mem.MemTotal - mem.MemAvailable,
      memTotal: mem.MemTotal,
      rxBps: Math.round(((rx - last.rx) * 8) / sec),
      txBps: Math.round(((tx - last.tx) * 8) / sec),
      diskFree: disk.bavail * disk.bsize,
      diskTotal: disk.blocks * disk.bsize,
    };
  }
  last = now;
}

sample();
setInterval(sample, 2000);
setInterval(() => {
  for (const [id, b] of beacons) if (Date.now() - b.at > 60000) beacons.delete(id);
}, 60000);

module.exports = { getStats, getStreams, beacon };
