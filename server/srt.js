const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { srtArgs } = require('./ladder.js');
const log = require('./logger.js');

let proc = null;

function startSrt() {
  const { srt, channels } = readConfig();
  const key = channels.find((c) => c.name === srt?.channel)?.key;
  if (!key || !(srt.passphrase?.length >= 10)) {
    log.warn('srt.off', { reason: 'needs a channel and a passphrase of 10 or more characters' });
    return;
  }
  const out = fs.createWriteStream('/var/log/streamhub/ffmpeg/srt.log', { flags: 'a' });
  const secrets = [key, srt.passphrase, encodeURIComponent(srt.passphrase)];
  const mask = (text) => secrets.reduce((t, x) => t.replaceAll(x, '***'), text);
  const self = spawn('ffmpeg', srtArgs(srt, key), { stdio: ['ignore', 'ignore', 'pipe'] });
  proc = self;
  out.write(`${new Date().toISOString()} listen udp ${srt.port} for channel ${srt.channel}\n`);
  self.stderr.on('data', (chunk) => out.write(mask(String(chunk))));
  self.on('exit', (code, signal) => {
    out.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
    if (proc === self) setTimeout(startSrt, 1000);
  });
}

function applySrt() {
  const old = proc;
  proc = null;
  old?.kill('SIGTERM');
  startSrt();
  if (proc) log.info('srt.listen', { port: readConfig().srt.port, channel: readConfig().srt.channel });
}

module.exports = { applySrt };
