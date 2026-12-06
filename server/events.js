const { readConfig } = require('./config.js');
const { fail } = require('./http.js');

const MUTE_MS = 600000;
const PER_IP = 300;
const ALL = 3000;
const clients = new Map();
const history = new Map();
const states = new Map();
const recs = new Map();
const lastSent = new Map();
const muted = new Map();
const opened = new Map();
let total = 0;
let nextId = 1;

const count = (ch) => clients.get(ch)?.size || 0;
const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
const shown = ({ id, name, text, at, owner }) => ({ id, name, text, at, owner });

function checkChannel(ch) {
  if (!readConfig().channels.some((c) => c.name === ch)) throw fail(404, 'No such channel');
}

function broadcast(ch, event, data) {
  for (const res of clients.get(ch) || []) send(res, event, data);
}

function open(req, res, ch, ip) {
  checkChannel(ch);
  if (total >= ALL || (opened.get(ip) || 0) >= PER_IP) throw fail(429, 'Too many open pages. Close a few tabs.');
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  total++;
  opened.set(ip, (opened.get(ip) || 0) + 1);
  if (!clients.has(ch)) clients.set(ch, new Set());
  clients.get(ch).add(res);
  send(res, 'state', { live: states.get(ch) || false });
  send(res, 'rec', { on: recs.get(ch) || false });
  for (const message of history.get(ch) || []) send(res, 'chat', shown(message));
  broadcast(ch, 'viewers', { n: count(ch) });
  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => {
    clearInterval(ping);
    total--;
    if (opened.get(ip) > 1) opened.set(ip, opened.get(ip) - 1);
    else opened.delete(ip);
    clients.get(ch).delete(res);
    broadcast(ch, 'viewers', { n: count(ch) });
  });
}

function reserved(name) {
  const plain = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return plain.includes('admin') || plain.includes('4stream') || plain.includes('moderator')
    || readConfig().channels.some((c) => c.name.replace(/-/g, '') === plain);
}

function post(ch, message) {
  history.set(ch, [...(history.get(ch) || []), message].slice(-50));
  broadcast(ch, 'chat', shown(message));
}

function chat(ip, { c, name, text, id }) {
  checkChannel(c);
  text = String(text || '').trim().slice(0, 200);
  name = String(name || '').trim().slice(0, 24) || 'Guest';
  const who = /^[a-z0-9]{8,32}$/.test(id || '') ? id : ip;
  if (!text) throw fail(400, 'Type a message first');
  const until = muted.get(`${c}|${who}`) || 0;
  if (until > Date.now()) {
    throw fail(403, `The channel owner muted you. Try again in ${Math.ceil((until - Date.now()) / 60000)} min.`);
  }
  if (reserved(name)) throw fail(400, 'This name is kept for the channel owner. Pick another name.');
  const now = Date.now();
  if (now - (lastSent.get(who) || 0) < 1000) throw fail(429, 'One message per second');
  lastSent.set(who, now);
  post(c, { id: nextId++, name, text, at: now, who });
}

function ownerChat(ch, text) {
  text = String(text || '').trim().slice(0, 200);
  if (!text) throw fail(400, 'Type a message first');
  post(ch, { id: nextId++, name: ch, text, at: Date.now(), owner: true });
}

function remove(ch, id) {
  const list = history.get(ch) || [];
  const message = list.find((m) => m.id === Number(id));
  if (!message) throw fail(404, 'This message is already gone');
  history.set(ch, list.filter((m) => m !== message));
  broadcast(ch, 'delete', { id: message.id });
  return message;
}

function mute(ch, id) {
  const message = (history.get(ch) || []).find((m) => m.id === Number(id));
  if (!message) throw fail(404, 'This message is already gone');
  if (message.owner) throw fail(400, 'You cannot mute yourself');
  muted.set(`${ch}|${message.who}`, Date.now() + MUTE_MS);
  for (const m of (history.get(ch) || []).filter((x) => x.who === message.who)) remove(ch, m.id);
  return { name: message.name, minutes: MUTE_MS / 60000 };
}

const messages = (ch) => (history.get(ch) || []).map(shown);

function setState(ch, live) {
  if (states.get(ch) === live) return;
  states.set(ch, live);
  broadcast(ch, 'state', { live });
}

function setRec(ch, on) {
  if (recs.get(ch) === on) return;
  recs.set(ch, on);
  broadcast(ch, 'rec', { on });
}

setInterval(() => {
  for (const [k, until] of muted) if (until < Date.now()) muted.delete(k);
  for (const [k, at] of lastSent) if (Date.now() - at > 60000) lastSent.delete(k);
}, 60000);

module.exports = { open, chat, ownerChat, remove, mute, messages, setState, setRec, count };
