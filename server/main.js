const http = require('node:http');
const { fail, readBody, readBytes, readJson } = require('./http.js');
const { getStats, beacon } = require('./stats.js');
const restream = require('./restream.js');
const live = require('./live.js');
const netsim = require('./netsim.js');
const events = require('./events.js');
const ingest = require('./ingest.js');
const { applySrt } = require('./srt.js');
const { watchVod, listVod } = require('./vod.js');

const ipOf = (req) => req.headers['x-real-ip'] || req.socket.remoteAddress;

const routes = {
  'GET /api/health': async () => ({ ok: true }),
  'GET /api/stats': async () => ({ ...(await getStats()), relays: restream.relays() }),
  'GET /api/vod': async () => listVod(),
  'GET /api/events': async (req, res, url) => events.open(req, res, url.searchParams.get('c')),
  'POST /api/chat': async (req) => events.chat(ipOf(req), await readJson(req)),
  'POST /api/beacon': async (req) => beacon(await readBody(req)),
};

const hooks = {
  '/hooks/publish': live.onPublish,
  '/hooks/publish_done': live.onPublishDone,
};

async function handleIngest(req, path, url) {
  const [, key, stop] = /^\/api\/ingest\/([^/]+)(\/stop)?$/.exec(path) || [];
  if (!key || req.method !== 'POST') throw fail(404, 'Not found');
  if (stop) return ingest.stop(decodeURIComponent(key));
  return ingest.push(decodeURIComponent(key), Number(url.searchParams.get('seq')), await readBytes(req, 8e6));
}

function reply(res, status, data) {
  if (data === undefined) res.writeHead(status).end();
  else res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
}

http.createServer(async (req, res) => {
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
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') return reply(res, 204);
    if (path.startsWith('/api/ingest/')) return reply(res, 200, (await handleIngest(req, path, url)) || {});
    const handler = routes[`${req.method === 'HEAD' ? 'GET' : req.method} ${path}`];
    if (!handler) return reply(res, 404);
    const data = await handler(req, res, url);
    if (!res.headersSent) reply(res, data === undefined ? 204 : 200, data);
  } catch (err) {
    if (err.status) return res.headersSent || reply(res, err.status, { error: err.message });
    console.error(new Date().toISOString(), req.method, path, err.message);
    if (!res.headersSent) reply(res, 500);
  }
}).listen(8090, '127.0.0.1', () => console.log('StreamHub server on 127.0.0.1:8090'));

restream.watch();
live.resume().catch((err) => console.error('resume:', err.message));
applySrt();
watchVod();
