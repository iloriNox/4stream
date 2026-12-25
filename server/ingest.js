const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { fail } = require('./http.js');

const sessions = new Map();

function keepShape(size) {
  const [, w, h] = /^(\d{2,4})x(\d{2,4})$/.exec(size || '') || [];
  if (!w) return [];
  const box = [w, h].map((n) => n - (n % 2)).join(':');
  return ['-vf', `scale=${box}:force_original_aspect_ratio=decrease,pad=${box}:-1:-1,setsar=1`];
}

function start(key, size) {
  const args = ['-hide_banner', '-loglevel', 'warning', '-i', 'pipe:0', ...keepShape(size),
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency',
    '-force_key_frames', 'expr:gte(t,n_forced*1)', '-r', '30',
    '-c:a', 'aac', '-ar', '44100', '-b:a', '128k', '-f', 'flv', `rtmp://127.0.0.1/live/${key}`];
  const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  const out = fs.createWriteStream('/var/log/4stream/ffmpeg/ingest.log', { flags: 'a' });
  out.write(`${new Date().toISOString()} browser stream start\n`);
  proc.stderr.on('data', (chunk) => out.write(String(chunk).replaceAll(key, '***')));
  proc.stdin.on('error', () => {});
  const session = { proc, next: 0, held: new Map(), timer: null };
  proc.on('exit', (code, signal) => {
    session.ended = true;
    out.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
  });
  sessions.set(key, session);
  return session;
}

function stop(key) {
  const session = sessions.get(key);
  if (!session) return;
  clearTimeout(session.timer);
  session.proc.stdin.end();
  sessions.delete(key);
}

function push(key, seq, data, size) {
  const channel = readConfig().channels.find((c) => c.key && c.key === key);
  if (!channel) throw fail(403, 'Wrong stream key');
  if (seq === 0) stop(key);
  const session = seq === 0 ? start(key, size) : sessions.get(key);
  if (!session || session.ended) throw fail(409, 'Stream stopped, start again');
  session.held.set(seq, data);
  while (session.held.has(session.next)) {
    session.proc.stdin.write(session.held.get(session.next));
    session.held.delete(session.next);
    session.next++;
  }
  clearTimeout(session.timer);
  session.timer = setTimeout(() => stop(key), 10000);
  return { channel: channel.name };
}

module.exports = { push, stop };
