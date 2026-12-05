const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { getStreams } = require('./stats.js');

const running = new Map();
const retry = new Map();
const mask = (text, key) => (key ? text.split(key).join('***') : text);
const config = () => JSON.parse(fs.readFileSync('/etc/streamhub/config.json', 'utf8'));

function startRelay(channel, dest) {
  const id = `${channel}|${dest.name}`;
  const args = ['-nostdin', '-hide_banner', '-loglevel', 'warning',
    '-i', `rtmp://127.0.0.1/live/${channel}`, '-c', 'copy', '-f', 'flv', dest.url + dest.key];
  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const log = fs.createWriteStream(`/var/log/streamhub/ffmpeg/relay-${dest.name}.log`, { flags: 'a' });
  const started = Date.now();
  log.write(`${new Date().toISOString()} start: ${mask(args.join(' '), dest.key)}\n`);
  proc.stderr.on('data', (chunk) => log.write(mask(String(chunk), dest.key)));
  proc.on('exit', (code) => {
    running.delete(id);
    log.end(`${new Date().toISOString()} stop, code ${code}\n`);
    if (proc.stopped) return;
    const tries = Date.now() - started > 60000 ? 1 : (retry.get(id)?.tries || 0) + 1;
    retry.set(id, { tries, at: Date.now() + Math.min(30, 2 ** tries) * 1000 });
  });
  running.set(id, proc);
}

function stopRelay(id) {
  const proc = running.get(id);
  if (!proc) return;
  proc.stopped = true;
  proc.kill('SIGTERM');
}

async function sync() {
  const live = new Set((await getStreams()).map((s) => s.name));
  const wanted = new Map();
  for (const dest of config().destinations || []) {
    const channel = dest.channel || 'main';
    if (dest.enabled && dest.key && live.has(channel)) wanted.set(`${channel}|${dest.name}`, { channel, dest });
  }
  for (const id of running.keys()) if (!wanted.has(id)) stopRelay(id);
  for (const id of retry.keys()) if (!wanted.has(id)) retry.delete(id);
  for (const [id, { channel, dest }] of wanted) {
    if (!running.has(id) && Date.now() >= (retry.get(id)?.at || 0)) startRelay(channel, dest);
  }
}

function watch() {
  setInterval(() => sync().catch((err) => console.error('restream:', err.message)), 5000);
}

const relays = () => [...running.keys()];

module.exports = { watch, relays };
