const { readConfig, writeConfig } = require('./config.js');
const { fail, ipOf, readJson } = require('./http.js');
const { getStreams } = require('./stats.js');
const live = require('./live.js');
const restream = require('./restream.js');
const events = require('./events.js');
const vod = require('./vod.js');
const log = require('./logger.js');

const TRIES = 20;
const BLOCK_MS = 300000;
const tries = new Map();

function owner(req) {
  const ip = ipOf(req);
  const now = Date.now();
  const t = tries.get(ip) || { n: 0, first: now, until: 0 };
  if (now < t.until) throw fail(429, 'Too many wrong keys from this network. Try again in 5 minutes.');
  const key = String(req.headers['x-stream-key'] || '').trim();
  const channel = key && readConfig().channels.find((c) => c.key === key);
  if (channel) return channel.name;
  if (now - t.first > BLOCK_MS) Object.assign(t, { n: 0, first: now });
  t.n++;
  if (t.n >= TRIES) Object.assign(t, { n: 0, until: now + BLOCK_MS });
  tries.set(ip, t);
  log.warn('studio.key.wrong', { ip });
  throw fail(403, 'This key does not open a channel. Copy the key again and paste it here.');
}

function edit(name, change) {
  const config = readConfig();
  const result = change(config.channels.find((c) => c.name === name), config);
  writeConfig(config);
  return result;
}

async function info(name) {
  const channel = readConfig().channels.find((c) => c.name === name);
  const s = (await getStreams()).find((x) => x.name === name);
  return {
    name,
    live: live.isLive(name),
    record: channel.record !== false,
    recording: live.isRecording(name),
    stream: s && { width: s.width, height: s.height, fps: s.fps, codec: s.codec, kbps: Math.round(s.bwIn / 1000),
      seconds: Math.round(s.timeMs / 1000) },
    viewers: s?.viewers || 0,
    pages: events.count(name),
    restream: (channel.restream || []).map((d) => ({ name: d.name, url: d.url, hasKey: Boolean(d.key),
      enabled: Boolean(d.enabled), state: restream.state(name, d) })),
    srt: { port: channel.srt?.port, passphrase: channel.srt?.passphrase,
      latencyMs: readConfig().srt?.latencyMs || 200 },
    videos: vod.listAll().filter((v) => v.channel === name),
    chat: events.messages(name),
  };
}

function setAuto(name, { on }) {
  edit(name, (c) => { c.record = Boolean(on); });
  log.info('studio.record.auto', { channel: name, on: Boolean(on) });
}

function saveRestream(name, { platform, url, key, enabled }) {
  edit(name, (c) => {
    const dest = (c.restream || []).find((d) => d.name === platform);
    if (!dest) throw fail(404, 'Unknown platform');
    if (url !== undefined) {
      if (!/^rtmps?:\/\/\S+$/.test(url)) throw fail(400, 'The server URL starts with rtmp:// or rtmps://');
      dest.url = url;
    }
    if (key) dest.key = String(key).trim();
    dest.enabled = Boolean(enabled);
    if (dest.enabled && !dest.key) throw fail(400, `Paste your ${platform} stream key first, then turn it on.`);
  });
  log.info('studio.restream', { channel: name, platform, enabled: Boolean(enabled) });
}

function ownVideo(name, id) {
  const mine = vod.listAll().some((v) => v.id === id && v.channel === name);
  if (!mine) throw fail(404, 'This video is not on your channel');
}

const routes = {
  'GET /api/studio/me': (name) => info(name),
  'POST /api/studio/record': async (name, req) => setAuto(name, await readJson(req)),
  'POST /api/studio/recording': async (name, req) => live.record(name, Boolean((await readJson(req)).on)),
  'POST /api/studio/restream': async (name, req) => saveRestream(name, await readJson(req)),
  'POST /api/studio/upload': (name, req, url) => vod.upload(req, url.searchParams.get('name'),
    { limit: 2e9, channel: name }),
  'POST /api/studio/videos/rename': async (name, req) => {
    const body = await readJson(req);
    ownVideo(name, body.id);
    return vod.rename(body);
  },
  'POST /api/studio/videos/delete': async (name, req) => {
    const body = await readJson(req);
    ownVideo(name, body.id);
    return vod.removeVod(body);
  },
  'POST /api/studio/chat': async (name, req) => events.ownerChat(name, (await readJson(req)).text),
  'POST /api/studio/chat/delete': async (name, req) => { events.remove(name, (await readJson(req)).id); },
  'POST /api/studio/chat/mute': async (name, req) => events.mute(name, (await readJson(req)).id),
};

async function handle(req, res, url) {
  const route = routes[`${req.method} ${url.pathname}`];
  if (!route) throw fail(404, 'Not found');
  return route(owner(req), req, url);
}

module.exports = { handle };
