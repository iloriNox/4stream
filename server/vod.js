const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const { pipeline } = require('node:stream/promises');
const { ladderArgs } = require('./ladder.js');
const { fail } = require('./http.js');
const log = require('./logger.js');

const DIR = '/srv/streamhub/vod';
const UPLOADS = '/srv/streamhub/uploads';
const HLS = '/srv/streamhub/hls';
const INDEX = `${DIR}/index.json`;
const LOG = '/var/log/streamhub/ffmpeg/vod.log';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const queue = [];
const settling = new Set();
const uploading = new Map();
let items = [];
let busy = false;

function run(args, stdio) {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { stdio });
    if (proc.pid) os.setPriority(proc.pid, 10);
    proc.on('error', reject);
    proc.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))));
  });
}

function transcodeVod(input, id, stdio = 'inherit') {
  const out = `${HLS}/${id}`;
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  return run(ladderArgs(input, out, { live: false }), stdio);
}

const sizeOf = (file) => {
  try {
    return fs.statSync(file).size;
  } catch {
    return 0;
  }
};

async function thumb(file, out, stdio) {
  for (const at of ['5', '0']) {
    await run(['-v', 'error', '-y', '-ss', at, '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2',
      `${out}/thumb.jpg`], stdio);
    if (sizeOf(`${out}/thumb.jpg`) > 0) return;
  }
}

const probe = (file) => new Promise((resolve) => {
  execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
    (err, out) => resolve(err ? 0 : Math.round(Number(out))));
});

function finished(out) {
  try {
    const master = fs.readFileSync(`${out}/master.m3u8`, 'utf8');
    const first = master.split('\n').find((line) => line && !line.startsWith('#'));
    return fs.readFileSync(`${out}/${first}`, 'utf8').includes('#EXT-X-ENDLIST');
  } catch {
    return false;
  }
}

function describe(id, file) {
  const m = /^(.+)-(\d{10})$/.exec(id);
  if (m) return { title: `Live on ${m[1]}`, source: 'live', channel: m[1], createdAt: Number(m[2]) * 1000 };
  const title = id.charAt(0).toUpperCase() + id.slice(1).replace(/[-_]+/g, ' ');
  return { title, source: 'upload', createdAt: Math.round(fs.statSync(file).mtimeMs) };
}

function load() {
  try {
    return JSON.parse(fs.readFileSync(INDEX, 'utf8'));
  } catch {
    return [];
  }
}

function save() {
  fs.writeFileSync(`${INDEX}.tmp`, JSON.stringify(items, null, 2));
  fs.renameSync(`${INDEX}.tmp`, INDEX);
}

function update(id, fields) {
  const item = items.find((x) => x.id === id);
  if (item) Object.assign(item, fields);
  else items.push({ id, ...fields });
  save();
}

function remove(id) {
  if (!items.some((x) => x.id === id)) return;
  items = items.filter((x) => x.id !== id);
  save();
  fs.rmSync(`${HLS}/vod-${id}`, { recursive: true, force: true });
}

async function prepare(id) {
  const file = `${DIR}/${id}.mp4`;
  const out = `${HLS}/vod-${id}`;
  const fd = fs.openSync(LOG, 'a');
  const stdio = ['ignore', 'ignore', fd];
  const custom = items.find((x) => x.id === id && x.custom);
  try {
    update(id, { ...describe(id, file), ...(custom && { title: custom.title }), status: 'processing' });
    if (!finished(out)) await transcodeVod(file, `vod-${id}`, stdio);
    if (!sizeOf(`${out}/thumb.jpg`)) await thumb(file, out, stdio);
    update(id, { duration: await probe(file), status: 'ready' });
    log.info('vod.ready', { id });
  } catch (err) {
    if (!fs.existsSync(file)) {
      remove(id);
      fs.rmSync(out, { recursive: true, force: true });
      return;
    }
    update(id, { status: 'failed' });
    log.error('vod.failed', { id, error: err.message });
  } finally {
    fs.closeSync(fd);
  }
}

async function pump() {
  if (busy) return;
  busy = true;
  while (queue.length) await prepare(queue.shift());
  busy = false;
}

async function settle(name) {
  if (settling.has(name)) return;
  settling.add(name);
  let size = -1;
  while (sizeOf(`${DIR}/${name}`) !== size) {
    size = sizeOf(`${DIR}/${name}`);
    await wait(3000);
  }
  settling.delete(name);
  const id = name.slice(0, -4);
  if (!size) return remove(id);
  if (!queue.includes(id)) queue.push(id);
  pump();
}

function watchVod() {
  items = load();
  for (const item of items) if (!fs.existsSync(`${DIR}/${item.id}.mp4`)) remove(item.id);
  const files = fs.readdirSync(DIR).filter((name) => name.endsWith('.mp4'))
    .sort((a, b) => fs.statSync(`${DIR}/${b}`).mtimeMs - fs.statSync(`${DIR}/${a}`).mtimeMs);
  for (const name of files) {
    if (items.find((x) => `${x.id}.mp4` === name)?.status !== 'ready') settle(name);
  }
  fs.watch(DIR, (event, name) => name?.endsWith('.mp4') && settle(name));
}

const listVod = () => [...items].sort((a, b) => b.createdAt - a.createdAt);

function listAll() {
  const sending = [...uploading.values()].map((job) => ({ id: job.id, title: job.title, createdAt: job.createdAt,
    source: 'upload', status: 'uploading', progress: Math.floor((100 * job.received) / job.total) }));
  return [...sending, ...listVod()];
}

function newId(name) {
  let base = String(name || '').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 40) || 'video';
  if (/-\d{10}$/.test(base)) base += '-v';
  let id = base;
  for (let n = 2; fs.existsSync(`${DIR}/${id}.mp4`) || uploading.has(id) || items.some((x) => x.id === id); n++) {
    id = `${base}-${n}`;
  }
  return id;
}

const streamsOf = (file) => new Promise((resolve) => {
  execFile('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name', '-of', 'csv=p=0', file],
    (err, out) => {
      const list = err ? [] : out.trim().split('\n').map((line) => line.split(','));
      resolve({ video: list.find((s) => s[1] === 'video')?.[0], audio: list.find((s) => s[1] === 'audio')?.[0] });
    });
});

async function convert(id, raw) {
  const out = `${UPLOADS}/${id}.mp4`;
  const logFd = fs.openSync(LOG, 'a');
  try {
    const { video, audio } = await streamsOf(raw);
    if (!video) throw new Error('no video stream');
    const args = ['-v', 'error', '-y', '-i', raw];
    if (!audio) args.push('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest');
    args.push('-map', '0:v:0', '-map', audio ? '0:a:0' : '1:a:0');
    args.push(...(video === 'h264' ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21',
      '-pix_fmt', 'yuv420p']));
    args.push(...(audio === 'aac' ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '128k']));
    args.push('-movflags', '+faststart', out);
    await run(args, ['ignore', 'ignore', logFd]);
    fs.renameSync(out, `${DIR}/${id}.mp4`);
    log.info('vod.converted', { id, video, audio: audio || 'none' });
  } catch (err) {
    update(id, { status: 'failed' });
    log.error('vod.convert.failed', { id, error: err.message });
  } finally {
    fs.closeSync(logFd);
    fs.rmSync(raw, { force: true });
    fs.rmSync(out, { force: true });
  }
}

async function upload(req, name) {
  const total = Number(req.headers['content-length']);
  if (!total) throw fail(411, 'The file size is missing');
  if (total > 4e9) throw fail(413, 'Files up to 4 GB');
  const disk = fs.statfsSync(DIR);
  if (disk.bavail * disk.bsize < total * 3) throw fail(507, 'Not enough disk space for this file');
  const id = newId(name);
  const title = String(name).replace(/\.[^.]*$/, '').trim().slice(0, 80) || id;
  const raw = `${UPLOADS}/${id}.upload`;
  const job = { id, title, received: 0, total, createdAt: Date.now() };
  uploading.set(id, job);
  try {
    req.on('data', (chunk) => { job.received += chunk.length; });
    await pipeline(req, fs.createWriteStream(raw));
    if (job.received !== total) throw fail(400, 'The upload stopped before the end');
  } catch (err) {
    fs.rmSync(raw, { force: true });
    log.warn('vod.upload.failed', { id, error: err.message });
    throw err.status ? err : fail(400, 'The upload stopped before the end');
  } finally {
    uploading.delete(id);
  }
  update(id, { title, custom: true, source: 'upload', status: 'converting', createdAt: job.createdAt });
  log.info('vod.uploaded', { id, bytes: total });
  convert(id, raw);
  return { id };
}

function rename({ id, title }) {
  title = String(title || '').trim();
  if (!items.some((x) => x.id === id)) throw fail(404, 'No such video');
  if (!title || title.length > 80) throw fail(400, 'Use 1 to 80 characters');
  update(id, { title, custom: true });
  log.info('vod.renamed', { id });
}

function removeVod({ id }) {
  if (!items.some((x) => x.id === id)) throw fail(404, 'No such video');
  queue.splice(0, queue.length, ...queue.filter((x) => x !== id));
  fs.rmSync(`${DIR}/${id}.mp4`, { force: true });
  remove(id);
  log.info('vod.deleted', { id });
}

if (require.main === module) {
  transcodeVod(process.argv[2], process.argv[3]).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { transcodeVod, watchVod, listVod, listAll, upload, rename, removeVod };
