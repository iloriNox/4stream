const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { srtArgs, srtWatchArgs } = require('./ladder.js');
const log = require('./logger.js');

const procs = new Map();
const watchers = new Map();
const wanted = new Set();
const WATCH_GAP = 100;

function startSrt(name) {
  const config = readConfig();
  const channel = config.channels.find((c) => c.name === name);
  const srt = { latencyMs: config.srt?.latencyMs || 200, ...channel?.srt };
  if (!channel?.key || !srt.port || !(srt.passphrase?.length >= 10)) {
    log.warn('srt.off', { channel: name, reason: 'needs a port and a passphrase of 10 or more characters' });
    return;
  }
  const out = fs.createWriteStream(`/var/log/4stream/ffmpeg/srt-${name}.log`, { flags: 'a' });
  const secrets = [channel.key, srt.passphrase, encodeURIComponent(srt.passphrase)];
  const mask = (text) => secrets.reduce((t, x) => t.replaceAll(x, '***'), text);
  const self = spawn('ffmpeg', srtArgs(srt, channel.key), { stdio: ['ignore', 'ignore', 'pipe'] });
  procs.set(name, self);
  out.write(`${new Date().toISOString()} listen udp ${srt.port} for channel ${name}\n`);
  self.stderr.on('data', (chunk) => out.write(mask(String(chunk))));
  self.on('exit', (code, signal) => {
    out.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
    setTimeout(() => {
      if (procs.get(name) !== self) return;
      procs.delete(name);
      startSrt(name);
    }, 1000);
  });
}

function applySrt() {
  for (const [name, proc] of procs) {
    procs.delete(name);
    proc.kill('SIGTERM');
  }
  const { channels } = readConfig();
  for (const c of channels) startSrt(c.name);
  log.info('srt.listen', { ports: channels.map((c) => `${c.name}:${c.srt?.port}`) });
}

function watchPort(name) {
  const port = readConfig().channels.find((c) => c.name === name)?.srt?.port;
  return port ? port + WATCH_GAP : null;
}

function watchSrt(name) {
  const port = watchPort(name);
  wanted.add(name);
  if (!port || watchers.has(name)) return;
  const out = fs.createWriteStream(`/var/log/4stream/ffmpeg/srt-watch-${name}.log`, { flags: 'a' });
  const latency = readConfig().srt?.latencyMs || 200;
  const self = spawn('ffmpeg', srtWatchArgs(name, port, latency), { stdio: ['ignore', 'ignore', 'pipe'] });
  watchers.set(name, self);
  out.write(`${new Date().toISOString()} serve udp ${port} for channel ${name}\n`);
  self.stderr.on('data', (chunk) => out.write(chunk));
  self.on('exit', (code, signal) => {
    out.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
    if (watchers.get(name) !== self) return;
    watchers.delete(name);
    setTimeout(() => wanted.has(name) && watchSrt(name), 1000);
  });
  log.info('srt.watch', { channel: name, port });
}

function unwatchSrt(name) {
  wanted.delete(name);
  const proc = watchers.get(name);
  watchers.delete(name);
  proc?.kill('SIGTERM');
}

module.exports = { applySrt, watchSrt, unwatchSrt, watchPort };
