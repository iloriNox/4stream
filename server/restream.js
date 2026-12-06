const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { getStreams } = require('./stats.js');
const log = require('./logger.js');

const running = new Map();
const retry = new Map();
const mask = (text, key) => (key ? text.split(key).join('***') : text);

function startRelay(channel, dest) {
  const id = `${channel}|${dest.name}`;
  const args = ['-nostdin', '-hide_banner', '-loglevel', 'warning',
    '-i', `rtmp://127.0.0.1/live/${channel}`, '-c', 'copy', '-f', 'flv', dest.url + dest.key];
  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const file = `relay-${channel}-${dest.name.toLowerCase()}.log`;
  const out = fs.createWriteStream(`/var/log/4stream/ffmpeg/${file}`, { flags: 'a' });
  const started = Date.now();
  out.write(`${new Date().toISOString()} start: ${mask(args.join(' '), dest.key)}\n`);
  proc.stderr.on('data', (chunk) => out.write(mask(String(chunk), dest.key)));
  proc.on('exit', (code) => {
    running.delete(id);
    out.end(`${new Date().toISOString()} stop, code ${code}\n`);
    if (proc.stopped) return;
    const tries = Date.now() - started > 60000 ? 1 : (retry.get(id)?.tries || 0) + 1;
    retry.set(id, { tries, at: Date.now() + Math.min(30, 2 ** tries) * 1000 });
    log.warn('relay.exit', { channel, name: dest.name, code, retryIn: Math.min(30, 2 ** tries) });
  });
  running.set(id, proc);
  log.info('relay.start', { channel, name: dest.name });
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
  for (const { name: channel, restream = [] } of readConfig().channels) {
    for (const dest of restream) {
      if (dest.enabled && dest.key && live.has(channel)) wanted.set(`${channel}|${dest.name}`, { channel, dest });
    }
  }
  for (const id of running.keys()) if (!wanted.has(id)) stopRelay(id);
  for (const id of retry.keys()) if (!wanted.has(id)) retry.delete(id);
  for (const [id, { channel, dest }] of wanted) {
    if (!running.has(id) && Date.now() >= (retry.get(id)?.at || 0)) startRelay(channel, dest);
  }
}

function watch() {
  setInterval(() => sync().catch((err) => log.error('restream.sync', { error: err.message })), 5000);
}

const relays = () => [...running.keys()];

function state(channel, dest) {
  const id = `${channel}|${dest.name}`;
  if (running.has(id)) return 'running';
  return retry.has(id) ? 'retrying' : 'idle';
}

module.exports = { watch, relays, state };
