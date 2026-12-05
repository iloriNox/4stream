const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { readConfig } = require('./config.js');
const { ladderArgs, dashArgs, thumbArgs } = require('./ladder.js');
const { getStreams } = require('./stats.js');
const { setState } = require('./events.js');

const dirs = (channel) => [`/srv/streamhub/hls/${channel}`, `/srv/streamhub/dash/${channel}`];
const live = new Set();
const jobs = new Map();
const sessions = new Map();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const byKey = (key) => readConfig().channels.find((c) => c.key && c.key === key);
const byName = (name) => readConfig().channels.find((c) => c.name === name);

function startLadder(channel) {
  const session = crypto.randomBytes(4).toString('hex');
  const [hls, dash] = dirs(channel);
  for (const dir of [hls, dash]) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }
  const args = [...ladderArgs(`rtmp://127.0.0.1/live/${channel}`, hls, { session }), ...dashArgs(dash, session),
    ...thumbArgs(hls)];
  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const log = fs.createWriteStream(`/var/log/streamhub/ffmpeg/transcode-${channel}.log`, { flags: 'a' });
  log.write(`${new Date().toISOString()} start ${channel} session ${session}\n`);
  proc.stderr.pipe(log, { end: false });
  const job = { proc, session };
  proc.on('exit', (code, signal) => {
    job.done = true;
    log.end(`${new Date().toISOString()} exit ${code ?? signal}\n`);
    if (jobs.get(channel) === job) jobs.delete(channel);
    if (code === 0 || job.stopped || !live.has(channel)) return;
    setTimeout(() => live.has(channel) && !jobs.has(channel) && startLadder(channel), 2000);
  });
  jobs.set(channel, job);
  sessions.set(channel, session);
  announce(channel, session);
}

function playable(channel) {
  try {
    const dir = `/srv/streamhub/hls/${channel}`;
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
  setState(channel, false);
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
  for (let i = 0; i < 30 && live.has(channel); i++) {
    await wait(300);
    if ((await getStreams()).some((s) => s.name === channel)) return startLadder(channel);
  }
  live.delete(channel);
}

async function onPublish(form) {
  const channel = byKey(form.get('name'));
  if (!channel || live.has(channel.name)) return { status: 403 };
  waitThenStart(channel.name);
  return { status: 302, location: channel.name };
}

async function onPublishDone(form) {
  const channel = byKey(form.get('name'));
  if (channel) stopLadder(channel.name);
  return { status: 200 };
}

async function resume() {
  for (const s of await getStreams()) if (byName(s.name)) waitThenStart(s.name);
}

module.exports = { onPublish, onPublishDone, resume };
