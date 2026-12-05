const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const { ladderArgs } = require('./ladder.js');

const DIR = '/srv/streamhub/vod';
const HLS = '/srv/streamhub/hls';
const INDEX = `${DIR}/index.json`;
const LOG = '/var/log/streamhub/ffmpeg/vod.log';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const queue = [];
const settling = new Set();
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
  const log = fs.openSync(LOG, 'a');
  const stdio = ['ignore', 'ignore', log];
  try {
    update(id, { ...describe(id, file), status: 'processing' });
    if (!finished(out)) await transcodeVod(file, `vod-${id}`, stdio);
    if (!sizeOf(`${out}/thumb.jpg`)) await thumb(file, out, stdio);
    update(id, { duration: await probe(file), status: 'ready' });
    console.log('vod ready', id);
  } catch (err) {
    if (fs.existsSync(file)) update(id, { status: 'failed' });
    console.error('vod failed', id, err.message);
  } finally {
    fs.closeSync(log);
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

if (require.main === module) {
  transcodeVod(process.argv[2], process.argv[3]).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { transcodeVod, watchVod, listVod };
