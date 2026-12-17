import { parseM3u8, tierOf } from './hls.js';
import { parseMpd } from './dash.js';
import { MSE, attach } from './mse.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function hevcCodec(b, at, entry) {
  const space = ['', 'A', 'B', 'C'][b[at + 1] >> 6];
  let flags = 0;
  for (let k = 0; k < 4; k++) flags = flags * 256 + b[at + 2 + k];
  let reversed = 0;
  for (let k = 0; k < 32; k++) reversed = reversed * 2 + (Math.floor(flags / 2 ** k) % 2);
  const constraints = [...b.slice(at + 6, at + 12)];
  while (constraints.length && !constraints.at(-1)) constraints.pop();
  const tier = `${b[at + 1] & 0x20 ? 'H' : 'L'}${b[at + 12]}`;
  const parts = [`${entry}.${space}${b[at + 1] & 0x1f}`, reversed.toString(16), tier];
  return [...parts, ...constraints.map((c) => c.toString(16))].join('.');
}

function av1Codec(b, at) {
  const depth = b[at + 2] & 0x40 ? (b[at + 2] & 0x20 ? 12 : 10) : 8;
  return `av01.${b[at + 1] >> 5}.${String(b[at + 1] & 0x1f).padStart(2, '0')}${b[at + 2] & 0x80 ? 'H' : 'M'}`
    + `.${String(depth).padStart(2, '0')}`;
}

export function codecsOf(init) {
  const bytes = new Uint8Array(init);
  const find = (name) => {
    for (let i = 4; i < bytes.length - 4; i++) {
      if (String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]) === name) return i + 4;
    }
    return -1;
  };
  const codecs = [];
  const avc = find('avcC');
  const hevc = find('hvcC');
  const av1 = find('av1C');
  if (avc > 0) codecs.push('avc1.' + [1, 2, 3].map((k) => bytes[avc + k].toString(16).padStart(2, '0')).join(''));
  if (hevc > 0) codecs.push(hevcCodec(bytes, hevc, find('hvc1') > 0 ? 'hvc1' : 'hev1'));
  if (av1 > 0) codecs.push(av1Codec(bytes, av1));
  if (find('mp4a') > 0) codecs.push('mp4a.40.2');
  return codecs.join(',');
}

const typeOf = (init) => `video/mp4; codecs="${codecsOf(init)}"`;
const lastEnd = (ranges) => (ranges.length ? ranges.end(ranges.length - 1) : 0);
const bigger = (a, b) => b.tier - a.tier || b.width * b.height - a.width * a.height || b.bandwidth - a.bandwidth;

export class Player extends EventTarget {
  constructor(video) {
    super();
    this.video = video;
    this.session = 0;
    this.maxBuffer = 30;
    this.bandwidth = 0;
    this.levels = [];
    this.level = -1;
    this.want = 0;
    this.auto = true;
    this.query = '';
    this.tracks = [];
    this.pending = new Set();
    video.addEventListener('seeking', () => this.onSeeking());
    video.addEventListener('waiting', () => this.skipGap());
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  abort() {
    for (const controller of this.pending) controller.abort();
  }

  async load(url, { live = false } = {}) {
    const session = ++this.session;
    this.abort();

    if (!MSE) {
      this.video.src = url;
      return;
    }

    const main = await this.getPlaylist(url);
    const single = { url, width: main.width || 0, height: main.height || 0, bandwidth: main.bandwidth || 0 };
    this.levels = (main.variants.length ? main.variants : [single])
      .map((l) => ({ ...l, tier: tierOf(l.width, l.height) })).sort(bigger);
    if (this.auto) this.want = this.startLevel();
    this.want = Math.min(this.want, this.levels.length - 1);
    const playlist = main.variants.length ? await this.getPlaylist(this.levels[this.want].url) : main;
    if (live && !playlist.live) throw new Error('offline');
    const top = this.want > 0 ? await this.getPlaylist(this.levels[0].url).catch(() => playlist) : playlist;
    this.delay = Math.max(5, 2 * Math.max(playlist.target, top.target) + 2);

    const source = new MSE();
    attach(this.video, source);
    await new Promise((resolve) => source.addEventListener('sourceopen', resolve, { once: true }));
    if (session !== this.session) return;

    const segments = playlist.tracks[0].segments;
    const last = segments[segments.length - 1];
    if (!playlist.live) source.duration = last.start + last.duration;

    const inits = await this.getInits(playlist);
    if (inits.some(({ type }) => !MSE.isTypeSupported(type))) throw new Error('codec');
    this.source = source;
    this.tracks = inits.map(({ type }) => ({ type, buffer: source.addSourceBuffer(type) }));
    await Promise.all(inits.map(({ data }, i) => this.append(this.tracks[i], data)));
    this.setPlaylist(playlist);
    this.level = this.want;
    this.appended = [];
    this.clock = 0;
    this.emit('levels');
    this.emit('level');

    const from = last.start + last.duration - this.delay;
    this.seekTracks(playlist.live ? (segments.findLast((s) => s.start <= from) || segments[0]).start : 0);
    this.started = false;
    this.run(session);
  }

  stop() {
    this.session++;
    this.abort();
  }

  setPlaylist(playlist) {
    this.playlist = playlist;
    playlist.tracks.forEach((track, i) => {
      this.tracks[i].segments = track.segments;
    });
  }

  startLevel() {
    const index = this.levels.findIndex((l) => l.tier && l.tier <= 480);
    return index < 0 ? this.levels.length - 1 : index;
  }

  timeOf(segment) {
    if (this.playlist?.live && this.clock && segment.pdt) return segment.pdt / 1000 - this.clock;
    return segment.start;
  }

  seekTracks(time) {
    for (const track of this.tracks) {
      const segment = track.segments.filter((s) => this.timeOf(s) <= time + 0.1).pop() || track.segments[0];
      const done = segment && this.timeOf(segment) + segment.duration <= time + 0.1;
      track.nextSn = segment ? segment.sn + (done ? 1 : 0) : 0;
    }
  }

  setLevel(index) {
    this.auto = index < 0;
    if (this.auto || index === this.want) return;
    this.want = index;
    this.abort();
  }

  async switchTo(index) {
    const playlist = await this.getPlaylist(this.levels[index].url);
    const inits = await this.getInits(playlist);
    inits.forEach(({ type }, i) => {
      if (type !== this.tracks[i].type) this.tracks[i].buffer.changeType(type);
      this.tracks[i].type = type;
    });
    const resume = await this.dropAhead();
    await Promise.all(inits.map(({ data }, i) => this.append(this.tracks[i], data)));
    this.setPlaylist(playlist);
    if (resume > 0) this.seekTracks(resume);
    this.level = index;
    this.emit('level');
  }

  async dropAhead() {
    const track = this.tracks[0];
    const have = this.video.currentTime + this.ahead();
    const time = this.video.currentTime + (this.playlist.live ? 1 : 2);
    const current = this.playlist.live
      ? this.appended.find((a) => a.end > time)
      : track.segments.find((s) => s.start + s.duration > time);
    const end = current ? current.end ?? current.start + current.duration : have;
    if (end >= have) return have;
    await this.update(track, () => track.buffer.remove(end, Infinity));
    this.appended = this.appended.filter((a) => a.end <= end + 0.05);
    return end;
  }

  nextJob() {
    let best = null;
    for (const track of this.tracks) {
      if (this.playlist.live && track.segments.length && track.nextSn < track.segments[0].sn) {
        track.nextSn = track.segments[0].sn;
      }
      const segment = track.segments.find((s) => s.sn === track.nextSn);
      const end = lastEnd(track.buffer.buffered);
      if (segment && (!best || end < best.end)) best = { track, segment, end };
    }
    return best;
  }

  async run(session) {
    let refreshed = Date.now();

    while (session === this.session) {
      if (this.auto && this.chooseLevel) this.want = this.chooseLevel();
      if (this.want !== this.level) {
        try {
          await this.switchTo(this.want);
          refreshed = Date.now();
        } catch {
          await wait(1000);
        }
        continue;
      }

      const playlist = this.playlist;
      if (playlist.live && Date.now() - refreshed > playlist.target * 500) {
        try {
          this.setPlaylist(await this.getPlaylist(this.levels[this.level].url));
          refreshed = Date.now();
        } catch {
          this.emit('offline');
          return;
        }
        continue;
      }

      const job = this.nextJob();
      if (!job) {
        const idle = this.source.readyState === 'open' && this.tracks.every((t) => !t.buffer.updating);
        if (!playlist.live && idle) this.source.endOfStream();
        await wait(300);
        continue;
      }

      if (this.ahead() > this.maxBuffer) {
        await wait(300);
        continue;
      }

      const { track, segment } = job;
      const main = track === this.tracks[0];
      try {
        const data = await this.getBytes(segment.url, main ? segment.duration : 0);
        if (session !== this.session) return;
        const before = lastEnd(track.buffer.buffered);
        await this.append(track, data);
        this.skipGap();
        if (main) {
          this.appended.push({ sn: segment.sn, start: before, end: lastEnd(track.buffer.buffered) });
          if (this.appended.length > 30) this.appended.shift();
          if (segment.pdt && before > 0) this.clock = segment.pdt / 1000 - before;
        }
        track.nextSn++;
        await this.trim();
        if (playlist.live) this.followLive();
      } catch (error) {
        if (error.name !== 'AbortError') await wait(1000);
      }
    }
  }

  followLive() {
    const ranges = this.video.buffered;
    if (!ranges.length) return;
    const start = ranges.start(0);
    const end = ranges.end(ranges.length - 1);
    const delay = this.delay;
    if (!this.started || end - this.video.currentTime > delay + 8) {
      this.video.currentTime = Math.max(start, end - delay);
      this.started = true;
      this.video.play().catch(() => {});
      this.emit('live');
    }
  }

  onSeeking() {
    if (!this.tracks.length || !this.playlist || this.playlist.live) return;
    if (this.ahead() > 0) return;
    this.seekTracks(this.video.currentTime);
    this.abort();
  }

  skipGap() {
    const ranges = this.video.buffered;
    const time = this.video.currentTime;
    for (let i = 0; i < ranges.length; i++) {
      const start = ranges.start(i);
      if (start <= time && time < ranges.end(i) - 0.2) return;
      if (start > time && start - time < 1) this.video.currentTime = start + 0.01;
    }
  }

  latency() {
    if (!this.playlist?.live || !this.clock) return null;
    return (Date.now() + (this.skew || 0)) / 1000 - this.clock - this.video.currentTime;
  }

  ahead() {
    const ranges = this.video.buffered;
    const time = this.video.currentTime;
    let end = time;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= end + 0.5 && ranges.end(i) > end) end = ranges.end(i);
    }
    return end - time;
  }

  async trim() {
    const time = this.video.currentTime;
    for (const track of this.tracks) {
      const ranges = track.buffer.buffered;
      if (ranges.length && time - ranges.start(0) > 40) {
        await this.update(track, () => track.buffer.remove(0, time - 20));
      }
    }
  }

  append(track, data) {
    return this.update(track, () => track.buffer.appendBuffer(data));
  }

  update(track, action) {
    return new Promise((resolve, reject) => {
      track.buffer.addEventListener('updateend', resolve, { once: true });
      track.buffer.addEventListener('error', reject, { once: true });
      try {
        action();
      } catch (error) {
        reject(error);
      }
    });
  }

  withQuery(url) {
    if (!this.query) return url;
    return url + (url.includes('?') ? '&' : '?') + this.query;
  }

  async getPlaylist(url) {
    const response = await fetch(this.withQuery(url), { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const skew = Date.parse(response.headers.get('date')) + 500 - Date.now();
    if (skew && !this.query) this.skew = (this.skew ?? skew) * 0.9 + skew * 0.1;
    const text = await response.text();
    return (text.startsWith('#EXTM3U') ? parseM3u8 : parseMpd)(text, response.url);
  }

  getInits(playlist) {
    return Promise.all(playlist.tracks.map(async (track) => {
      const data = await this.getBytes(track.init);
      return { data, type: track.type || typeOf(data) };
    }));
  }

  async getBytes(url, duration = 0) {
    const controller = new AbortController();
    this.pending.add(controller);
    try {
      return await this.download(url, duration, controller);
    } finally {
      this.pending.delete(controller);
    }
  }

  async download(url, duration, controller) {
    const started = performance.now();
    const elapsed = () => (performance.now() - started) / 1000;
    const response = await fetch(this.withQuery(url), { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const total = Number(response.headers.get('content-length')) || 0;
    let data;
    if (duration && total) {
      data = new Uint8Array(total);
      const reader = response.body.getReader();
      let bytes = 0;
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        data.set(part.value, bytes);
        bytes += part.value.length;
        if (bytes < total && this.abandon?.(bytes, total, elapsed(), duration)) {
          controller.abort();
          throw new DOMException('Segment too slow', 'AbortError');
        }
      }
    } else {
      data = new Uint8Array(await response.arrayBuffer());
    }
    if (duration) {
      const seconds = elapsed();
      this.bandwidth = (data.byteLength * 8) / seconds;
      this.emit('segment', { bytes: data.byteLength, seconds, duration, bandwidth: this.bandwidth });
    }
    return data.buffer;
  }
}
