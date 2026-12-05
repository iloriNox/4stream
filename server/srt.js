const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { srtArgs } = require('./ladder.js');

let proc = null;

function startSrt() {
  const { srt, channels } = readConfig();
  const key = channels.find((c) => c.name === srt?.channel)?.key;
  if (!key || !(srt.passphrase?.length >= 10)) {
    console.log('SRT off: needs a channel and a passphrase of 10 or more characters');
    return;
  }
  const log = fs.createWriteStream('/var/log/streamhub/ffmpeg/srt.log', { flags: 'a' });
  const mask = (text) => text.replaceAll(key, '***').replaceAll(srt.passphrase, '***');
  const self = spawn('ffmpeg', srtArgs(srt, key), { stdio: ['ignore', 'ignore', 'pipe'] });
  proc = self;
  log.write(`${new Date().toISOString()} listen udp ${srt.port} for channel ${srt.channel}\n`);
  self.stderr.on('data', (chunk) => log.write(mask(String(chunk))));
  self.on('exit', (code, signal) => {
    log.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
    if (proc === self) setTimeout(startSrt, 1000);
  });
}

function applySrt() {
  const old = proc;
  proc = null;
  old?.kill('SIGTERM');
  startSrt();
}

module.exports = { applySrt };
