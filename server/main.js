const http = require('node:http');
const { getStats, beacon } = require('./stats.js');
const restream = require('./restream.js');
const live = require('./live.js');
const netsim = require('./netsim.js');
const { applySrt } = require('./srt.js');

const readBody = (req) => new Promise((resolve, reject) => {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 10000) req.destroy();
  });
  req.on('end', () => resolve(body));
  req.on('error', reject);
});

const routes = {
  'GET /api/health': async () => ({ ok: true }),
  'GET /api/stats': async () => ({ ...(await getStats()), relays: restream.relays() }),
  'POST /api/beacon': async (req) => {
    beacon(await readBody(req));
    return null;
  },
};

const hooks = {
  '/hooks/publish': live.onPublish,
  '/hooks/publish_done': live.onPublishDone,
};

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
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    const handler = routes[`${req.method === 'HEAD' ? 'GET' : req.method} ${path}`];
    if (!handler) {
      res.writeHead(404).end();
      return;
    }
    const data = await handler(req);
    if (data === null) res.writeHead(204).end();
    else res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
  } catch (err) {
    console.error(new Date().toISOString(), req.method, path, err.message);
    res.writeHead(500).end();
  }
}).listen(8090, '127.0.0.1', () => console.log('StreamHub server on 127.0.0.1:8090'));

restream.watch();
live.resume().catch((err) => console.error('resume:', err.message));
applySrt();
