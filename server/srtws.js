const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { srtWatchArgs, srtPullArgs } = require('./ladder.js');
const { watchPort } = require('./srt.js');
const { accept, frame, readFrame } = require('./ws.js');
const log = require('./logger.js');

const LOCAL_GAP = 100;
const MAX = 100;
const MAX_GOP = 2000;
const relays = new Map();
const wanted = new Set();
let open = 0;

function openRelay(channel) {
  wanted.add(channel);
  if (!watchPort(channel) || relays.has(channel)) return;
  const port = watchPort(channel) + LOCAL_GAP;
  const latency = readConfig().srt?.latencyMs || 200;
  const out = fs.createWriteStream(`/var/log/4stream/ffmpeg/srt-web-${channel}.log`, { flags: 'a' });
  const serve = spawn('ffmpeg', srtWatchArgs(channel, port, latency, '127.0.0.1'), { stdio: ['ignore', 'ignore', 'pipe'] });
  const pull = spawn('ffmpeg', srtPullArgs(port, latency), { stdio: ['ignore', 'pipe', 'pipe'] });
  const relay = { procs: [serve, pull], clients: new Set(), head: new Map(), gop: [], rest: Buffer.alloc(0), skip: 13 };
  relays.set(channel, relay);
  out.write(`${new Date().toISOString()} web relay on udp ${port} for channel ${channel}\n`);
  for (const proc of relay.procs) {
    proc.stderr.on('data', (chunk) => out.write(chunk));
    proc.on('exit', () => {
      if (relays.get(channel) !== relay) return;
      drop(channel);
      setTimeout(() => wanted.has(channel) && openRelay(channel), 1000);
    });
  }
  pull.stdout.on('data', (chunk) => readTags(relay, chunk));
  log.info('srtws.start', { channel, port });
}

function drop(channel) {
  const relay = relays.get(channel);
  relays.delete(channel);
  for (const proc of relay.procs) proc.kill('SIGKILL');
  for (const { socket } of relay.clients) socket.end(frame(Buffer.alloc(0), 8));
  log.info('srtws.stop', { channel });
}

function closeRelay(channel) {
  wanted.delete(channel);
  if (relays.has(channel)) drop(channel);
}

function readTags(relay, chunk) {
  relay.rest = Buffer.concat([relay.rest, chunk]);
  let at = relay.skip;
  while (at + 11 <= relay.rest.length) {
    const end = at + 11 + relay.rest.readUIntBE(at + 1, 3);
    if (end + 4 > relay.rest.length) break;
    onTag(relay, relay.rest.subarray(at, end));
    at = end + 4;
  }
  if (at > relay.rest.length) return;
  relay.rest = relay.rest.subarray(at);
  relay.skip = 0;
}

function onTag(relay, tag) {
  const type = tag[0];
  const message = frame(tag);
  const setup = type === 18 || tag[12] === 0;
  if (setup) relay.head.set(type, message);
  else {
    if (type === 9 && tag[11] >> 4 === 1) relay.gop = [];
    else if (!relay.gop.length) return;
    if (relay.gop.length < MAX_GOP) relay.gop.push(message);
  }
  for (const client of relay.clients) {
    if (client.ready) send(client, message);
    else welcome(relay, client);
  }
}

function welcome(relay, client) {
  if (!relay.gop.length || relay.gop.length >= MAX_GOP) return;
  client.ready = true;
  for (const message of [...relay.head.values(), ...relay.gop]) send(client, message);
}

function send({ socket }, message) {
  if (socket.writableLength > 8e6) socket.destroy();
  else socket.write(message);
}

function watch(req, socket, channel) {
  const relay = relays.get(channel);
  if (!relay) return socket.end('HTTP/1.1 404 Not Found\r\n\r\n');
  if (!accept(req, socket, open < MAX)) return;
  open++;
  const client = { socket, ready: false };
  relay.clients.add(client);
  welcome(relay, client);
  socket.on('data', (data) => readFrame(data)?.opcode === 8 && socket.end());
  socket.on('close', () => {
    open--;
    relay.clients.delete(client);
  });
}

module.exports = { openRelay, closeRelay, watch };
