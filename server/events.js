const { readConfig } = require('./config.js');
const { fail } = require('./http.js');

const clients = new Map();
const history = new Map();
const states = new Map();
const lastSent = new Map();

const count = (ch) => clients.get(ch)?.size || 0;
const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

function checkChannel(ch) {
  if (!readConfig().channels.some((c) => c.name === ch)) throw fail(404, 'No such channel');
}

function broadcast(ch, event, data) {
  for (const res of clients.get(ch) || []) send(res, event, data);
}

function open(req, res, ch) {
  checkChannel(ch);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  if (!clients.has(ch)) clients.set(ch, new Set());
  clients.get(ch).add(res);
  send(res, 'state', { live: states.get(ch) || false });
  for (const message of history.get(ch) || []) send(res, 'chat', message);
  broadcast(ch, 'viewers', { n: count(ch) });
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => {
    clearInterval(ping);
    clients.get(ch).delete(res);
    broadcast(ch, 'viewers', { n: count(ch) });
  });
}

function chat(ip, { c, name, text }) {
  checkChannel(c);
  text = String(text || '').trim().slice(0, 200);
  if (!text) throw fail(400, 'Empty message');
  const now = Date.now();
  if (now - (lastSent.get(ip) || 0) < 1000) throw fail(429, 'One message per second');
  lastSent.set(ip, now);
  const message = { name: String(name || '').trim().slice(0, 24) || 'Guest', text, at: now };
  history.set(c, [...(history.get(c) || []), message].slice(-50));
  broadcast(c, 'chat', message);
}

function setState(ch, live) {
  if (states.get(ch) === live) return;
  states.set(ch, live);
  broadcast(ch, 'state', { live });
}

module.exports = { open, chat, setState, count };
