const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { ladderArgs, dashArgs, thumbArgs, rungs } = require('./ladder.js');
const { getStreams } = require('./stats.js');
const { setState, setRec } = require('./events.js');
const { fail } = require('./http.js');
const log = require('./logger.js');
const { watchSrt, unwatchSrt } = require('./srt.js');
const { openRelay, closeRelay } = require('./srtws.js');

const dirs = (channel) => [`/srv/4stream/hls/${channel}`, `/srv/4stream/dash/${channel}`];
const live = new Set();
const jobs = new Map();
const sessions = new Map();
const recording = new Set();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const byKey = (key) => readConfig().channels.find((c) => c.key && c.key === key);
const byName = (name) => readConfig().channels.find((c) => c.name === name);

function startLadder(channel, source) {
  const session = crypto.randomBytes(4).toString('hex');
  const list = rungs(source);
  const [hls, dash] = dirs(channel);
  for (const dir of [hls, dash]) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }
  const args = [...ladderArgs(`rtmp://127.0.0.1/live/${channel}`, hls, { session, list }), ...dashArgs(dash, session),
    ...thumbArgs(hls)];
  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const out = fs.createWriteStream(`/var/log/4stream/ffmpeg/transcode-${channel}.log`, { flags: 'a' });
  out.write(`${new Date().toISOString()} start ${channel} session ${session}\n`);
  proc.stderr.pipe(out, { end: false });
  const job = { proc, session };
  proc.on('exit', (code, signal) => {
    job.done = true;
    out.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
    if (jobs.get(channel) === job) jobs.delete(channel);
    if (code === 0 || job.stopped || !live.has(channel)) return;
    log.warn('ladder.exit', { channel, code, signal, retryIn: 2 });
    setTimeout(() => live.has(channel) && !jobs.has(channel) && startLadder(channel, source), 2000);
  });
  jobs.set(channel, job);
  watchSrt(channel);
  openRelay(channel);
  sessions.set(channel, session);
  log.info('ladder.start', { channel, session, source, levels: list.map((l) => l.name + (l.copy ? ' copy' : '')) });
  announce(channel, session);
}

function playable(channel) {
  try {
    const dir = `/srv/4stream/hls/${channel}`;
    const first = fs.readFileSync(`${dir}/master.m3u8`, 'utf8').split('\n').find((l) => l && !l.startsWith('#'));
    return fs.readFileSync(`${dir}/${first}`, 'utf8').split('#EXTINF').length > 3;
  } catch {
    return false;
  }
}

async function announce(channel, session) {
  for (let i = 0; i < 60 && live.has(channel) && sessions.get(channel) === session; i++) {
    if (playable(channel)) return setState(channel, true);
    await wait(1000);
  }
}

function stopLadder(channel) {
  live.delete(channel);
  unwatchSrt(channel);
  closeRelay(channel);
  recording.delete(channel);
  setState(channel, false);
  setRec(channel, false);
  const session = sessions.get(channel);
  setTimeout(() => {
    if (live.has(channel) || sessions.get(channel) !== session) return;
    for (const dir of dirs(channel)) fs.rmSync(dir, { recursive: true, force: true });
  }, 60000);
  const job = jobs.get(channel);
  if (!job) return;
  job.stopped = true;
  setTimeout(() => job.done || job.proc.kill('SIGTERM'), 5000);
  setTimeout(() => job.done || job.proc.kill('SIGKILL'), 10000);
}

async function waitThenStart(channel) {
  live.add(channel);
  for (let i = 0; i < 40 && live.has(channel); i++) {
    await wait(300);
    const s = (await getStreams()).find((x) => x.name === channel);
    if (!s || (!s.height && i < 30)) continue;
    applyRecord(channel);
    return startLadder(channel, { width: s.width, height: s.height, fps: s.fps, codec: s.codec });
  }
  live.delete(channel);
}

async function record(channel, on) {
  if (!live.has(channel)) throw fail(409, 'Go live first, then start recording.');
  const action = on ? 'start' : 'stop';
  const response = await fetch(`http://127.0.0.1/control/record/${action}?app=live&name=${channel}&rec=`);
  if (!response.ok) throw fail(502, 'The recorder did not answer. Try again in a few seconds.');
  if (on) recording.add(channel);
  else recording.delete(channel);
  setRec(channel, on);
  log.info('record', { channel, on });
}

async function applyRecord(channel) {
  if (!live.has(channel)) return;
  try {
    await record(channel, byName(channel)?.record !== false);
  } catch (err) {
    log.warn('record.control.failed', { channel, error: err.message });
  }
}

async function onPublish(form) {
  const ip = form.get('addr');
  const channel = byKey(form.get('name'));
  if (!channel || live.has(channel.name)) {
    log.warn('publish.denied', { ip, reason: channel ? 'busy' : 'wrong key' });
    return { status: 403 };
  }
  log.info('publish', { channel: channel.name, ip });
  waitThenStart(channel.name);
  return { status: 302, location: channel.name };
}

async function onPublishDone(form) {
  const channel = byKey(form.get('name'));
  if (channel) {
    log.info('publish.done', { channel: channel.name });
    stopLadder(channel.name);
  }
  return { status: 200 };
}

async function resume() {
  for (const s of await getStreams()) if (byName(s.name)) waitThenStart(s.name);
}

const isLive = (channel) => live.has(channel);
const isRecording = (channel) => recording.has(channel);

module.exports = { onPublish, onPublishDone, resume, isLive, isRecording, applyRecord, record };
