const { readConfig } = require('./config.js');

const DEFAULT = [
  { name: '720p', height: 720, video: '2800k', audio: '128k' },
  { name: '480p', height: 480, video: '1400k', audio: '128k' },
  { name: '360p', height: 360, video: '800k', audio: '96k' },
  { name: '240p', height: 240, video: '400k', audio: '64k' },
  { name: '144p', height: 144, video: '200k', audio: '64k' },
];

const levels = () => (readConfig().ladder || DEFAULT).filter((l) => l.enabled !== false);

function ladderArgs(input, out, { session = '', live = true, list = levels() } = {}) {
  const sec = live ? 2 : 4;
  const tag = session ? `${session}-` : '';
  const split = list.map((_, i) => `[s${i}]`).join('');
  const scales = list.map((l, i) => `[s${i}]scale=-2:${l.height}:out_range=full[v${i}]`).join(';');
  const args = ['-hide_banner', '-y', '-loglevel', 'warning', '-i', input,
    '-filter_complex', `[0:v]split=${list.length}${split};${scales}`];
  list.forEach((_, i) => args.push('-map', `[v${i}]`, '-map', '0:a'));
  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-color_range', 'pc', '-pix_fmt', 'yuv420p', '-bf', '0',
    '-force_key_frames', `expr:gte(t,n_forced*${sec})`, '-sc_threshold', '0', '-c:a', 'aac');
  list.forEach((l, i) => args.push(`-b:v:${i}`, l.video, `-maxrate:v:${i}`, l.video,
    `-bufsize:v:${i}`, `${parseInt(l.video, 10) * 2}k`, `-b:a:${i}`, l.audio));
  args.push('-f', 'hls', '-hls_time', String(sec), '-hls_segment_type', 'fmp4');
  if (live) args.push('-hls_list_size', '6', '-hls_flags', 'delete_segments+independent_segments+program_date_time');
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

module.exports = { ladderArgs, dashArgs, thumbArgs, srtArgs, levels };
