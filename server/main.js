const http = require('node:http');
const { fail, ipOf, readBody, readBytes, readJson } = require('./http.js');
const { getStats, beacon } = require('./stats.js');
const restream = require('./restream.js');
const live = require('./live.js');
const netsim = require('./netsim.js');
const events = require('./events.js');
const ingest = require('./ingest.js');
const { applySrt } = require('./srt.js');
const { watchVod, listPublic } = require('./vod.js');
const admin = require('./admin.js');
const studio = require('./studio.js');
const guest = require('./guest.js');
const auth = require('./auth.js');
const rtmpws = require('./rtmpws.js');
const srtws = require('./srtws.js');
const log = require('./logger.js');

const routes = {
  'GET /api/health': async () => ({ ok: true }),
  'GET /api/stats': async () => ({ ...(await getStats()), relays: restream.relays() }),
  'GET /api/vod': async () => listPublic(),
  'GET /api/events': async (req, res, url) => events.open(req, res, url.searchParams.get('c'), ipOf(req)),
  'POST /api/chat': async (req) => events.chat(ipOf(req), await readJson(req)),
  'POST /api/beacon': async (req) => beacon(await readBody(req)),
};

const hooks = {
  '/hooks/publish': live.onPublish,
  '/hooks/publish_done': live.onPublishDone,
};

async function handleIngest(req, path, url) {
  if (req.method !== 'POST') throw fail(404, 'Not found');
  const key = String(req.headers['x-stream-key'] || '');
  if (path.endsWith('/stop')) return ingest.stop(key);
  const { searchParams } = url;
  return ingest.push(key, Number(searchParams.get('seq')), await readBytes(req, 8e6), searchParams.get('size'));
}

function reply(res, status, data) {
  if (data === undefined) res.writeHead(status).end();
  else res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  try {
    if (path.startsWith('/hls/') || path.startsWith('/dash/')) {
      await netsim.serve(url, res);
      return;
    }
    if (req.method === 'POST' && hooks[path]) {
      const { status, location } = await hooks[path](new URLSearchParams(await readBody(req)));
      res.writeHead(status, location ? { Location: location } : {}).end();
      return;
    }
    if (!path.startsWith('/api/admin/')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Stream-Key, X-Guest-Id');
    }
    if (req.method === 'OPTIONS') return reply(res, 204);
    if (/^\/api\/ingest(\/stop)?$/.test(path)) return reply(res, 200, (await handleIngest(req, path, url)) || {});
    const handler = path.startsWith('/api/admin/') ? admin.handle
      : path.startsWith('/api/studio/') ? studio.handle
        : path.startsWith('/api/guest/') ? guest.handle
          : routes[`${req.method === 'HEAD' ? 'GET' : req.method} ${path}`];
    if (!handler) return reply(res, 404);
    const data = await handler(req, res, url);
    if (!res.headersSent) reply(res, data === undefined ? 204 : 200, data);
  } catch (err) {
    if (err.status) return res.headersSent || reply(res, err.status, { error: err.message });
    log.error('api.error', { method: req.method, path, error: err.message });
    if (!res.headersSent) reply(res, 500);
  }
});

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url, 'http://localhost');
  socket.on('error', () => {});
  if (url.pathname === '/api/rtmp') rtmpws.bridge(req, socket);
  else if (url.pathname === '/api/srt') srtws.watch(req, socket, url.searchParams.get('c'));
  else socket.end('HTTP/1.1 404 Not Found\r\n\r\n');
});
server.requestTimeout = 0;
server.listen(8090, '127.0.0.1', () => log.info('server.start', { port: 8090 }));

auth.ensurePassword();
restream.watch();
live.resume().catch((err) => log.error('resume.failed', { error: err.message }));
applySrt();
watchVod();
