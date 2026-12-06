const fs = require('node:fs');
const crypto = require('node:crypto');

const FILE = '/etc/4stream/config.json';
const OLD_LADDER = '720:2800k,480:1400k,360:800k,240:400k,144:200k';
const SRT_PORT = 9000;
const PLATFORMS = [
  { name: 'YouTube', url: 'rtmp://a.rtmp.youtube.com/live2/' },
  { name: 'Facebook', url: 'rtmps://live-api-s.facebook.com:443/rtmp/' },
  { name: 'Twitch', url: 'rtmp://ingest.global-contribute.live-video.net/app/' },
];

const hex = (n) => crypto.randomBytes(n).toString('hex');
const readConfig = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));

function writeConfig(config) {
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(`${FILE}.tmp`, FILE);
}

function fillChannel(config, channel) {
  channel.key ||= hex(12);
  channel.restream ||= [];
  for (const p of PLATFORMS) {
    if (!channel.restream.some((d) => d.name === p.name)) channel.restream.push({ ...p, key: '', enabled: false });
  }
  if (!channel.srt?.port) {
    const used = new Set(config.channels.map((c) => c.srt?.port).filter(Boolean));
    let port = SRT_PORT;
    while (used.has(port)) port++;
    channel.srt = { port, passphrase: channel.srt?.passphrase || '' };
  }
  channel.srt.passphrase ||= hex(8);
}

function fillKeys() {
  const config = readConfig();
  const old = config.srt || {};
  for (const c of config.channels) {
    c.restream ||= (config.destinations || []).filter((d) => (d.channel || 'main') === c.name)
      .map(({ name, url, key, enabled }) => ({ name, url, key, enabled }));
    if (!c.srt && old.channel === c.name && old.port) c.srt = { port: old.port, passphrase: old.passphrase };
  }
  for (const c of config.channels) fillChannel(config, c);
  delete config.destinations;
  config.srt = { latencyMs: old.latencyMs || 200 };
  if (config.ladder?.map((l) => `${l.height}:${l.video}`).join() === OLD_LADDER) delete config.ladder;
  writeConfig(config);
}

if (require.main === module) fillKeys();

module.exports = { readConfig, writeConfig, fillChannel };
