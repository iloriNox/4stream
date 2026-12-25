const { readConfig } = require('./config.js');

const DEFAULT = [
  { name: '1440p', height: 1440, video: '9000k', audio: '160k' },
  { name: '1080p', height: 1080, video: '5000k', audio: '128k' },
  { name: '720p', height: 720, video: '2800k', audio: '128k' },
  { name: '480p', height: 480, video: '1400k', audio: '128k' },
  { name: '360p', height: 360, video: '800k', audio: '96k' },
  { name: '240p', height: 240, video: '400k', audio: '64k' },
  { name: '144p', height: 144, video: '200k', audio: '64k' },
];

const PRESETS = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium'];
const CODECS = {
  h264: (preset) => ['-c:v', 'libx264', '-preset', preset, '-sc_threshold', '0'],
  h265: (preset) => ['-c:v', 'libx265', '-preset', preset, '-tag:v', 'hvc1',
    '-x265-params', 'scenecut=0:log-level=error'],
  av1: (preset, sec) => ['-c:v', 'libsvtav1', '-preset', String(12 - PRESETS.indexOf(preset)),
    '-svtav1-params', `scd=0:keyint=${sec}s`],
};

const levels = () => (readConfig().ladder || DEFAULT).filter((l) => l.enabled !== false)
  .sort((a, b) => b.height - a.height);
const video = () => ({ codec: 'h264', preset: 'veryfast', ...readConfig().video });
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const TIERS = [144, 240, 360, 480, 720, 1080, 1440, 2160, 4320];
const box = (t, tall) => (tall ? [t, even((t * 16) / 9)] : [even((t * 16) / 9), t]);
const fits = (w, h, t) => box(t, h > w).every((b, i) => [w, h][i] <= b * 1.02);
const tierOf = (w, h) => TIERS.find((t) => fits(w, h, t)) || Math.min(w, h);

function rungs(source = {}, list = levels(), codec = video()) {
  const height = even(source.height || 720);
  const width = even(source.width || (height * 16) / 9);
  const tier = tierOf(width, height);
  const fps = Number(source.fps) > 30 ? 30 : 0;
  const native = tier <= list[0].height;
  const copy = native && !source.rotate && /^h264$/i.test(source.codec || '') && codec.codec === 'h264';
  const out = list.filter((l) => !fits(width, height, l.height))
    .map((l) => ({ ...l, box: box(l.height, height > width), fps }));
  if (native || !out.length) {
    const near = list.find((l) => l.height <= tier) || list[list.length - 1];
    out.unshift({ name: `${tier}p`, height, video: near.video, audio: near.audio, fps: copy ? 0 : fps, copy });
  }
  return out;
}

const perStream = (args, i) => args.map((a, k) => {
  if (k % 2) return a;
  return a.includes(':') ? `${a}:${i}` : `${a}:v:${i}`;
});

function ladderArgs(input, out, { session = '', live = true, list = rungs(), codec = video() } = {}) {
  const sec = live ? 1 : 2;
  const tag = session ? `${session}-` : '';
  const coded = list.filter((l) => !l.copy);
  const args = ['-hide_banner', '-y', '-loglevel', 'warning', '-i', input];
  if (coded.length) {
    const steps = coded.map((l, i) => {
      const from = i ? `[c${i - 1}]` : `[0:v]${l.fps ? `fps=${l.fps},` : ''}`;
      const to = i < coded.length - 1 ? `split=2[v${i}][c${i}]` : `null[v${i}]`;
      const size = l.box ? `${l.box.join(':')}:force_original_aspect_ratio=decrease:force_divisible_by=2`
        : 'trunc(iw/2)*2:trunc(ih/2)*2';
      return `${from}scale=${size}:out_range=full,${to}`;
    });
    args.push('-filter_complex', steps.join(';'));
  }
  let k = 0;
  list.forEach((l) => args.push('-map', l.copy ? '0:v:0' : `[v${k++}]`, '-map', '0:a'));
  const encoder = [...(CODECS[codec.codec] || CODECS.h264)(codec.preset, sec), '-color_range', 'pc',
    '-pix_fmt', 'yuv420p', '-bf', '0', '-force_key_frames', `expr:gte(t,n_forced*${sec})`];
  const peak = codec.codec === 'av1' ? 1.5 : 1;
  list.forEach((l, i) => {
    args.push(`-b:a:${i}`, l.audio);
    if (l.copy) return args.push(`-c:v:${i}`, 'copy');
    const kbps = parseInt(l.video, 10);
    return args.push(...perStream(encoder, i), `-b:v:${i}`, l.video, `-maxrate:v:${i}`,
      `${Math.round(kbps * peak)}k`, `-bufsize:v:${i}`, `${kbps * 2}k`);
  });
  args.push('-c:a', 'aac', '-f', 'hls', '-hls_time', String(sec), '-hls_segment_type', 'fmp4');
  if (live) args.push('-hls_list_size', '10', '-hls_flags', 'delete_segments+independent_segments+program_date_time');
  else args.push('-hls_playlist_type', 'vod', '-hls_list_size', '0', '-hls_flags', 'independent_segments');
  args.push('-master_pl_name', 'master.m3u8',
    '-var_stream_map', list.map((l, i) => `v:${i},a:${i},name:${l.name}`).join(' '),
    '-hls_fmp4_init_filename', `init-${tag}%v.mp4`,
    '-hls_segment_filename', `${out}/%v/seg-${tag}%05d.m4s`, `${out}/%v/index.m3u8`);
  return args;
}

function dashArgs(out, session) {
  return ['-map', '0:v', '-map', '0:a', '-c', 'copy', '-f', 'dash', '-seg_duration', '2',
    '-window_size', '10', '-extra_window_size', '5', '-use_template', '1', '-use_timeline', '1',
    '-adaptation_sets', 'id=0,streams=v id=1,streams=a',
    '-init_seg_name', `init-${session}-$RepresentationID$.m4s`,
    '-media_seg_name', `chunk-${session}-$RepresentationID$-$Number%05d$.m4s`, `${out}/manifest.mpd`];
}

const thumbArgs = (out) => ['-map', '0:v', '-vf', 'fps=1/5,scale=-2:270', '-q:v', '5', '-update', '1',
  `${out}/thumb.jpg`];

function srtArgs(srt, key) {
  const url = `srt://0.0.0.0:${srt.port}?mode=listener&latency=${srt.latencyMs * 1000}` +
    `&passphrase=${encodeURIComponent(srt.passphrase)}&pbkeylen=16`;
  return ['-hide_banner', '-nostats', '-loglevel', 'info', '-i', url,
    '-c', 'copy', '-f', 'flv', `rtmp://127.0.0.1/live/${key}`];
}

function srtWatchArgs(channel, port, latencyMs, host = '0.0.0.0') {
  const url = `srt://${host}:${port}?mode=listener&latency=${latencyMs * 1000}&pkt_size=1316`;
  return ['-hide_banner', '-nostats', '-loglevel', 'info', '-i', `rtmp://127.0.0.1/live/${channel}`,
    '-c', 'copy', '-f', 'mpegts', url];
}

function srtPullArgs(port, latencyMs) {
  const url = `srt://127.0.0.1:${port}?mode=caller&latency=${latencyMs * 1000}&connect_timeout=20000`;
  return ['-hide_banner', '-nostats', '-loglevel', 'info', '-fflags', 'nobuffer', '-analyzeduration', '5000000',
    '-i', url, '-c', 'copy', '-f', 'flv', '-flvflags', 'no_duration_filesize', '-flush_packets', '1', 'pipe:1'];
}

module.exports = { ladderArgs, dashArgs, thumbArgs, srtArgs, srtWatchArgs, srtPullArgs, levels, rungs, DEFAULT, CODECS, PRESETS };
