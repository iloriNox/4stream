import { Rtmp } from './rtmp.js';
import { initSegment, mediaSegment } from './fmp4.js';
import { MSE, attach } from './mse.js';
import { tierOf } from './hls.js';

const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
const hex = (n) => n.toString(16).padStart(2, '0');
const lastEnd = (ranges) => (ranges.length ? ranges.end(ranges.length - 1) : 0);

export class RtmpPlayer extends EventTarget {
  constructor(video, bridge) {
    super();
    this.video = video;
    this.bridge = bridge;
    this.levels = [];
    this.level = 0;
    this.want = 0;
    this.auto = false;
    this.query = '';
    this.bandwidth = 0;
    this.bytes = 0;
    video.addEventListener('seeking', () => this.onSeeking());
    video.addEventListener('pause', () => this.onPause(true));
    video.addEventListener('play', () => this.onPause(false));
    setInterval(() => this.tick(), 1000);
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  setLevel() {}

  latency() {
    return null;
  }

  stop() {
    this.rtmp?.close();
    this.rtmp = null;
    clearInterval(this.timer);
  }

  async load(url, { live = false } = {}) {
    this.stop();
    if (!MSE) throw new Error('mse');
    const { hostname, pathname } = new URL(url);
    const [, app, ...name] = pathname.split('/');
    Object.assign(this, { live, meta: {}, seq: 1, source: null, buffer: null, active: null, avcc: null,
      asc: null, started: false, ended: false, paused: false, gone: false });
    this.tracks = [{ id: 1, kind: 'video', samples: [] }, { id: 2, kind: 'audio', samples: [] }];
    const rtmp = (this.rtmp = new Rtmp(this.bridge));
    rtmp.onmedia = (type, ts, data) => this.onMedia(type, ts, data);
    rtmp.ondata = ([kind, info]) => kind === 'onMetaData' && this.onMeta(info);
    rtmp.onstatus = (code) => this.onStatus(code);
    try {
      await new Promise((resolve, reject) => {
        this.ready = resolve;
        this.failed = reject;
        setTimeout(() => reject(new Error('offline')), 10000);
        rtmp.onclose = () => {
          reject(new Error('offline'));
          if (!this.gone && this.source && this.live) this.emit('offline');
          this.gone = true;
        };
        rtmp.connect(app, `rtmp://${hostname}/${app}`)
          .then(() => rtmp.play(name.join('/'), 10000, live ? -1 : 0))
          .catch(reject);
      });
    } catch (err) {
      if (this.rtmp === rtmp) this.stop();
      throw err;
    }
  }

  onStatus(code) {
    if (code.endsWith('StreamNotFound') || code.endsWith('Play.Failed')) this.failed(new Error('offline'));
    if (code.endsWith('Seek.Notify') || code.endsWith('Unpause.Notify')) this.reset();
    if (code === 'NetStream.Play.Stop' && !this.live) this.finish();
    if (code.endsWith('UnpublishNotify') && !this.gone) {
      this.gone = true;
      this.emit('offline');
    }
  }

  onMeta(info) {
    this.meta = info || {};
    const rate = this.meta.videodatarate ? (this.meta.videodatarate + (this.meta.audiodatarate || 0)) * 1000 : 0;
    const { width = 0, height = 0 } = this.meta;
    this.levels = [{ width, height, tier: tierOf(width, height), bandwidth: rate || this.bandwidth }];
    this.fixed = Boolean(rate);
    if (this.source && !this.live && this.meta.duration) this.source.duration = this.meta.duration;
    this.emit('levels');
    this.emit('level');
  }

  onMedia(type, ts, d) {
    this.bytes += d.length;
    this.span = [Math.min(this.span?.[0] ?? ts, ts), Math.max(this.span?.[1] ?? ts, ts)];
    const [video, audio] = this.tracks;
    if (type === 9) {
      if (d[0] & 0x80 || (d[0] & 15) !== 7) return this.failed(new Error('codec'));
      if (d[1] === 0) this.avcc = d.slice(5);
      if (d[1] !== 1 || !this.avcc) return;
      const cto = ((d[2] << 24) | (d[3] << 16) | (d[4] << 8)) >> 8;
      this.add(video, { dts: ts, cto, key: d[0] >> 4 === 1, data: d.slice(5) });
      if (!this.active && (this.asc || video.samples.length > 30)) this.open();
      return;
    }
    if (d[0] >> 4 !== 10) return;
    if (d[1] === 0) this.asc = d.slice(2);
    else if (!this.active || this.active.includes(audio)) {
      this.add(audio, { dts: ts, cto: 0, key: true, data: d.slice(2) });
    }
  }

  add(t, s) {
    if (t.last) {
      const gap = s.dts - t.last.dts;
      if (gap > 0 && gap < 1000) t.dur = gap;
      t.last.duration = t.dur || 40;
      t.samples.push(t.last);
    }
    t.last = s;
  }

  reset() {
    for (const t of this.tracks) {
      t.samples = [];
      t.last = null;
    }
  }

  async open() {
    const rtmp = this.rtmp;
    const [video, audio] = this.tracks;
    Object.assign(video, { config: this.avcc, width: this.meta.width || 1280, height: this.meta.height || 720 });
    const codecs = [`avc1.${hex(this.avcc[1])}${hex(this.avcc[2])}${hex(this.avcc[3])}`];
    this.active = [video];
    if (this.asc) {
      const b = this.asc;
      Object.assign(audio, { config: b, rate: RATES[((b[0] & 7) << 1) | (b[1] >> 7)] || 44100,
        channels: (b[1] >> 3) & 15 || 2 });
      codecs.push(`mp4a.40.${b[0] >> 3}`);
      this.active.push(audio);
    } else audio.samples = [];
    const type = `video/mp4; codecs="${codecs.join(',')}"`;
    if (!MSE.isTypeSupported(type)) return this.failed(new Error('codec'));
    const source = new MSE();
    attach(this.video, source);
    await new Promise((resolve) => source.addEventListener('sourceopen', resolve, { once: true }));
    if (rtmp !== this.rtmp) return;
    if (!this.live && this.meta.duration) source.duration = this.meta.duration;
    this.source = source;
    this.buffer = source.addSourceBuffer(type);
    this.chain = this.update(() => this.buffer.appendBuffer(initSegment(this.active)));
    this.timer = setInterval(() => this.flush(), 250);
    await this.chain;
    this.ready();
  }

  flush() {
    const tracks = this.active.filter((t) => t.samples.length)
      .map((t) => ({ id: t.id, samples: t.samples.splice(0) }));
    if (tracks.length) this.queue(() => this.buffer.appendBuffer(mediaSegment(this.seq++, tracks)));
    const ranges = this.buffer.buffered;
    const time = this.video.currentTime;
    if (ranges.length && time - ranges.start(0) > 40) this.queue(() => this.buffer.remove(0, time - 20));
    if (this.live && ranges.length) this.follow(ranges);
    else if (this.video.readyState < 3) this.skipGap(ranges, time);
  }

  skipGap(ranges, time) {
    for (let i = 0; i < ranges.length; i++) {
      const start = ranges.start(i);
      if (start > time && start - time < 10) this.video.currentTime = start + 0.01;
    }
  }

  follow(ranges) {
    const end = lastEnd(ranges);
    if (this.started && end - this.video.currentTime < 4) return;
    this.video.currentTime = Math.max(ranges.start(0), end - 1);
    this.video.play().catch(() => {});
    if (!this.started) this.emit('live');
    this.started = true;
  }

  finish() {
    for (const t of this.active || []) {
      if (!t.last) continue;
      t.last.duration = t.dur || 40;
      t.samples.push(t.last);
      t.last = null;
    }
    if (!this.buffer) return;
    this.flush();
    this.ended = true;
    this.queue(() => this.source.readyState === 'open' && this.source.endOfStream());
  }

  onSeeking() {
    if (!this.buffer || this.live || this.ahead() > 0) return;
    this.ended = false;
    this.rtmp?.seek(Math.round(this.video.currentTime * 1000));
  }

  onPause(on) {
    if (!this.buffer || this.live || this.ended || this.video.ended || on === this.paused) return;
    this.paused = on;
    const at = on ? this.video.currentTime : lastEnd(this.video.buffered);
    this.rtmp?.pause(on, Math.round(at * 1000));
  }

  tick() {
    this.bandwidth = this.bytes * 8;
    this.bytes = 0;
    if (!this.rtmp) return;
    const seconds = this.span ? (this.span[1] - this.span[0]) / 1000 : 0;
    if (this.levels[0] && !this.fixed && seconds > 0.5) this.levels[0].bandwidth = this.bandwidth / seconds;
    this.span = null;
    this.emit('segment', { bytes: this.bandwidth / 8, seconds: 1, duration: 1, bandwidth: this.bandwidth });
  }

  ahead() {
    const ranges = this.video.buffered;
    const time = this.video.currentTime;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= time + 0.3 && time <= ranges.end(i)) return ranges.end(i) - time;
    }
    return 0;
  }

  queue(action) {
    this.chain = this.chain.then(() => this.update(action)).catch(() => {});
  }

  update(action) {
    return new Promise((resolve, reject) => {
      const done = () => {
        this.buffer.removeEventListener('error', reject);
        resolve();
      };
      if (this.source.readyState === 'closed') return resolve();
      this.buffer.addEventListener('updateend', done, { once: true });
      this.buffer.addEventListener('error', reject, { once: true });
      try {
        if (action() === false || !this.buffer.updating) done();
      } catch (err) {
        reject(err);
      }
    });
  }
}
