const http = require('node:http');
const { getStats, beacon } = require('./stats.js');
const restream = require('./restream.js');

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

http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const handler = routes[`${req.method} ${path}`];
  if (!handler) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await handler(req);
    if (data === null) res.writeHead(204).end();
    else res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
  } catch (err) {
    console.error(new Date().toISOString(), req.method, path, err.message);
    res.writeHead(500).end();
  }
}).listen(8090, '127.0.0.1', () => console.log('StreamHub server on 127.0.0.1:8090'));

restream.watch();
