const crypto = require('node:crypto');
const fs = require('node:fs');
const { readConfig, writeConfig, fillChannel } = require('./config.js');
const { fail, readJson, ipOf } = require('./http.js');
const auth = require('./auth.js');
const live = require('./live.js');
const restream = require('./restream.js');
const vod = require('./vod.js');
const { applySrt } = require('./srt.js');
const { DEFAULT, CODECS, PRESETS } = require('./ladder.js');
const log = require('./logger.js');

const NAME = /^[a-z0-9][a-z0-9-]{0,19}$/;
const LOGS = '/var/log/4stream';
const NGINX_LOGS = { 'nginx/access.log': '/usr/local/nginx/logs/access.log',
  'nginx/error.log': '/usr/local/nginx/logs/error.log' };
const newKey = () => crypto.randomBytes(12).toString('hex');

function edit(change) {
  const config = readConfig();
  const result = change(config);
  writeConfig(config);
  return result;
}

function channelOf(config, name) {
  const channel = config.channels.find((c) => c.name === name);
  if (!channel) throw fail(404, 'No such channel');
  return channel;
}

function channels() {
  return readConfig().channels.map((c) => ({ name: c.name, key: c.key, record: c.record !== false,
    live: live.isLive(c.name), srtPort: c.srt?.port, srtPass: c.srt?.passphrase || '' }));
}

function addChannel({ name }) {
  if (!NAME.test(name || '')) throw fail(400, 'Use 1 to 20 lowercase letters, digits or dashes');
  edit((config) => {
    if (config.channels.some((c) => c.name === name)) throw fail(409, 'This channel already exists');
    const channel = { name, key: newKey(), record: true };
    config.channels.push(channel);
    fillChannel(config, channel);
  });
  applySrt();
  log.info('channel.added', { channel: name });
}

function changeKey({ name }) {
  edit((config) => { channelOf(config, name).key = newKey(); });
  applySrt();
  log.info('channel.key.changed', { channel: name });
}

function deleteChannel({ name }) {
  edit((config) => {
    channelOf(config, name);
    if (live.isLive(name)) throw fail(409, 'The channel is live. Stop the stream first.');
    config.channels = config.channels.filter((c) => c.name !== name);
  });
  applySrt();
  log.info('channel.deleted', { channel: name });
}

async function setRecord({ name, on }) {
  edit((config) => { channelOf(config, name).record = Boolean(on); });
  await live.applyRecord(name);
  log.info('channel.record', { channel: name, on: Boolean(on) });
}

function destinations() {
  return readConfig().channels.flatMap((c) => (c.restream || []).map((d) => ({ name: d.name, channel: c.name,
    url: d.url, hasKey: Boolean(d.key), enabled: Boolean(d.enabled), state: restream.state(c.name, d) })));
}

function saveDestination({ name, channel, url, key, enabled }) {
  if (!/^rtmps?:\/\/\S+$/.test(url || '')) throw fail(400, 'The URL must start with rtmp:// or rtmps://');
  edit((config) => {
    const dest = (channelOf(config, channel).restream || []).find((d) => d.name === name);
    if (!dest) throw fail(404, 'No such destination');
    Object.assign(dest, { url, enabled: Boolean(enabled) });
    if (key) dest.key = String(key).trim();
    if (dest.enabled && !dest.key) throw fail(400, 'Add the stream key before you turn it on');
  });
  log.info('destination.saved', { name, channel, enabled: Boolean(enabled) });
}

function ladder() {
  const config = readConfig();
  return { levels: config.ladder || DEFAULT, video: { codec: 'h264', preset: 'veryfast', ...config.video },
    codecs: Object.keys(CODECS), presets: PRESETS };
}

function saveLadder({ levels, video }) {
  if (!Array.isArray(levels) || levels.length < 1 || levels.length > 8) throw fail(400, 'Use 1 to 8 levels');
  const clean = levels.map((l) => {
    const height = Number(l.height);
    if (!Number.isInteger(height) || height < 144 || height > 1440 || height % 2) {
      throw fail(400, 'Height must be an even number from 144 to 1440');
    }
    if (!/^\d{2,5}k$/.test(l.video || '') || !/^\d{2,3}k$/.test(l.audio || '')) {
      throw fail(400, 'Bitrates look like 2800k (video) and 128k (audio)');
    }
    return { name: `${height}p`, height, video: l.video, audio: l.audio, enabled: l.enabled !== false };
  }).sort((a, b) => b.height - a.height);
  if (!clean.some((l) => l.enabled)) throw fail(400, 'Keep at least one level on');
  if (new Set(clean.map((l) => l.height)).size !== clean.length) throw fail(400, 'Each height only once');
  if (!CODECS[video?.codec] || !PRESETS.includes(video?.preset)) throw fail(400, 'Unknown codec or preset');
  edit((config) => {
    config.ladder = clean;
    config.video = { codec: video.codec, preset: video.preset };
  });
  log.info('ladder.saved', { levels: clean.filter((l) => l.enabled).map((l) => l.name), ...video });
}

function srtSettings() {
  const config = readConfig();
  return { latencyMs: config.srt?.latencyMs || 200,
    channels: config.channels.map((c) => ({ name: c.name, port: c.srt?.port,
      passphrase: c.srt?.passphrase || '' })) };
}

function saveSrt({ port, passphrase, latencyMs, channel }) {
  port = Number(port);
  latencyMs = Number(latencyMs);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw fail(400, 'Port must be 1024 to 65535');
  if (String(passphrase || '').length < 10 || String(passphrase).length > 79) {
    throw fail(400, 'Passphrase needs 10 to 79 characters');
  }
  if (!Number.isInteger(latencyMs) || latencyMs < 20 || latencyMs > 8000) {
    throw fail(400, 'Latency must be 20 to 8000 ms');
  }
  edit((config) => {
    const target = channelOf(config, channel);
    if (config.channels.some((c) => c !== target && c.srt?.port === port)) {
      throw fail(409, 'Another channel uses this port. Pick a free one.');
    }
    target.srt = { port, passphrase: String(passphrase) };
    config.srt = { ...config.srt, latencyMs };
  });
  applySrt();
  log.info('srt.saved', { port, latencyMs, channel });
}

function logFiles() {
  const list = (dir, prefix) => fs.readdirSync(dir).filter((f) => f.endsWith('.log')).map((f) => prefix + f);
  return [...list(LOGS, ''), ...list(`${LOGS}/ffmpeg`, 'ffmpeg/'), ...Object.keys(NGINX_LOGS)];
}

function readLog(url) {
  const files = logFiles();
  const name = url.searchParams.get('file') || 'app.log';
  if (!files.includes(name)) throw fail(404, 'No such log file');
  const file = NGINX_LOGS[name] || `${LOGS}/${name}`;
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const length = Math.min(size, 256 * 1024);
    const buffer = Buffer.alloc(length);
    fs.readSync(fd, buffer, 0, length, size - length);
    return { files, name, lines: buffer.toString('utf8').split('\n').filter(Boolean).slice(-200) };
  } finally {
    fs.closeSync(fd);
  }
}

const routes = {
  'GET /api/admin/session': () => ({ ok: true }),
  'POST /api/admin/logout': (req, res) => auth.logout(req, res),
  'POST /api/admin/password': async (req) => auth.changePassword(req, await readJson(req)),
  'GET /api/admin/channels': () => channels(),
  'POST /api/admin/channels': async (req) => addChannel(await readJson(req)),
  'POST /api/admin/channels/key': async (req) => changeKey(await readJson(req)),
  'POST /api/admin/channels/delete': async (req) => deleteChannel(await readJson(req)),
  'POST /api/admin/channels/record': async (req) => setRecord(await readJson(req)),
  'GET /api/admin/destinations': () => destinations(),
  'POST /api/admin/destinations': async (req) => saveDestination(await readJson(req)),
  'GET /api/admin/ladder': () => ladder(),
  'POST /api/admin/ladder': async (req) => saveLadder(await readJson(req)),
  'GET /api/admin/vod': () => vod.listAll(),
  'POST /api/admin/vod': (req, res, url) => vod.upload(req, url.searchParams.get('name')),
  'POST /api/admin/vod/rename': async (req) => vod.rename(await readJson(req)),
  'POST /api/admin/vod/delete': async (req) => vod.removeVod(await readJson(req)),
  'GET /api/admin/srt': () => srtSettings(),
  'POST /api/admin/srt': async (req) => saveSrt(await readJson(req)),
  'GET /api/admin/logs': (req, res, url) => readLog(url),
};

async function handle(req, res, url) {
  const route = `${req.method} ${url.pathname}`;
  if (route === 'POST /api/admin/login') return auth.login(req, res, ipOf(req), await readJson(req));
  auth.check(req);
  if (!routes[route]) throw fail(404, 'Not found');
  return routes[route](req, res, url);
}

module.exports = { handle };
