const fs = require('node:fs');
const path = require('node:path');

const ROOT = '/srv/streamhub';
const RATES = { '400k': 50000, '1500k': 187500, '3m': 375000 };
const TYPES = {
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.mpd': 'application/dash+xml',
  '.m4s': 'video/iso.segment',
  '.mp4': 'video/mp4',
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function serve(url, res) {
  const rate = RATES[url.searchParams.get('netsim')];
  const file = path.join(ROOT, path.posix.normalize(decodeURIComponent(url.pathname)));
  const allowed = file.startsWith(`${ROOT}/hls/`) || file.startsWith(`${ROOT}/dash/`);
  if (!rate || !allowed) return res.writeHead(400).end();
  const data = await fs.promises.readFile(file).catch(() => null);
  if (!data) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Content-Length': data.length,
    'X-Accel-Buffering': 'no',
  });
  const step = rate / 10;
  for (let i = 0; i < data.length && !res.destroyed; i += step) {
    await wait(100);
    res.write(data.subarray(i, i + step));
  }
  res.end();
}

module.exports = { serve };
