import { parseM3u8 } from './hls.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  if (avc > 0) {
    const hex = [1, 2, 3].map((k) => bytes[avc + k].toString(16).padStart(2, '0'));
    codecs.push('avc1.' + hex.join(''));
  }
  if (find('mp4a') > 0) codecs.push('mp4a.40.2');
  return codecs.join(',');
}

const typeOf = (init) => `video/mp4; codecs="${codecsOf(init)}"`;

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
    video.addEventListener('seeking', () => this.onSeeking());
    video.addEventListener('waiting', () => this.skipGap());
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  async load(url, { live = false } = {}) {
    const session = ++this.session;
    this.controller?.abort();

    if (!window.MediaSource) {
      this.video.src = url;
      return;
    }

    const main = await this.getPlaylist(url);
    this.levels = main.variants.length ? main.variants : [{ url, height: 0, bandwidth: 0 }];
    this.want = Math.min(this.want, this.levels.length - 1);
    const playlist = main.variants.length ? await this.getPlaylist(this.levels[this.want].url) : main;
    if (live && !playlist.live) throw new Error('offline');

    const source = new MediaSource();
    this.video.src = URL.createObjectURL(source);
    await new Promise((resolve) => source.addEventListener('sourceopen', resolve, { once: true }));
    if (session !== this.session) return;

    const segments = playlist.segments;
    const last = segments[segments.length - 1];
    if (!playlist.live) source.duration = last.start + last.duration;

    const init = await this.getBytes(playlist.init);
    this.source = source;
    this.type = typeOf(init);
    this.buffer = source.addSourceBuffer(this.type);
    await this.append(init);
    this.playlist = playlist;
    this.level = this.want;
    this.appended = [];
    this.clock = 0;
    this.emit('levels');
    this.emit('level');

    const first = playlist.live ? Math.max(0, segments.length - 3) : 0;
    this.nextSn = segments[first].sn;
    this.started = false;
    this.run(session);
  }

  stop() {
    this.session++;
    this.controller?.abort();
  }

  setLevel(index) {
    this.auto = index < 0;
    if (this.auto || index === this.want) return;
    this.want = index;
    this.flush = true;
    this.controller?.abort();
  }

  async switchTo(index) {
    const playlist = await this.getPlaylist(this.levels[index].url);
    const init = await this.getBytes(playlist.init);
    const type = typeOf(init);
    if (type !== this.type) this.buffer.changeType(type);
    this.type = type;
    if (this.flush) await this.dropAhead();
    await this.append(init);
    this.playlist = playlist;
    this.level = index;
    this.emit('level');
  }

  async dropAhead() {
    this.flush = false;
    const time = this.video.currentTime + 1;
    const current = this.playlist.live
      ? this.appended.find((a) => a.end > time)
      : this.playlist.segments.find((s) => s.start + s.duration > time);
    if (!current) return;
    await this.update(() => this.buffer.remove(current.end ?? current.start + current.duration, Infinity));
    this.appended = this.appended.filter((a) => a.sn <= current.sn);
    this.nextSn = current.sn + 1;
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
      if (playlist.live && Date.now() - refreshed > playlist.target * 1000) {
        try {
          this.playlist = await this.getPlaylist(this.levels[this.level].url);
          refreshed = Date.now();
        } catch {
          this.emit('offline');
          return;
        }
        continue;
      }

      const segments = playlist.segments;
      if (playlist.live && segments.length && this.nextSn < segments[0].sn) this.nextSn = segments[0].sn;

      const segment = segments.find((s) => s.sn === this.nextSn);
      if (!segment) {
        if (!playlist.live && this.source.readyState === 'open' && !this.buffer.updating) this.source.endOfStream();
        await wait(300);
        continue;
      }

      if (this.ahead() > this.maxBuffer) {
        await wait(300);
        continue;
      }

      try {
        const data = await this.getBytes(segment.url, segment.duration);
        if (session !== this.session) return;
        const before = this.end();
        await this.append(data);
        this.appended.push({ sn: segment.sn, start: before, end: this.end() });
        if (this.appended.length > 30) this.appended.shift();
        if (segment.pdt && before > 0) this.clock = segment.pdt / 1000 - before;
        this.nextSn++;
        await this.trim();
        if (playlist.live) this.followLive();
      } catch (error) {
        if (error.name !== 'AbortError') await wait(1000);
      }
    }
  }

  followLive() {
    const ranges = this.buffer.buffered;
    if (!ranges.length) return;
    const start = ranges.start(0);
    const end = ranges.end(ranges.length - 1);
    if (!this.started || end - this.video.currentTime > 15) {
      this.video.currentTime = Math.max(start, end - 6);
      this.started = true;
      this.video.play().catch(() => {});
      this.emit('live');
    }
  }

  onSeeking() {
    if (!this.buffer || !this.playlist || this.playlist.live) return;
    const time = this.video.currentTime;
    if (this.ahead() > 0) return;
    const segments = this.playlist.segments;
    const target = segments.filter((s) => s.start <= time + 0.1).pop() || segments[0];
    this.nextSn = target.sn;
    this.controller?.abort();
  }

  skipGap() {
    const ranges = this.video.buffered;
    const time = this.video.currentTime;
    for (let i = 0; i < ranges.length; i++) {
      const start = ranges.start(i);
      if (start > time && start - time < 1) this.video.currentTime = start + 0.01;
    }
  }

  latency() {
    if (!this.playlist?.live || !this.clock) return null;
    return (Date.now() + (this.skew || 0)) / 1000 - this.clock - this.video.currentTime;
  }

  end() {
    const ranges = this.buffer.buffered;
    return ranges.length ? ranges.end(ranges.length - 1) : 0;
  }

  ahead() {
    const ranges = this.buffer.buffered;
    const time = this.video.currentTime;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= time + 0.3 && time <= ranges.end(i)) return ranges.end(i) - time;
    }
    return 0;
  }

  async trim() {
    const ranges = this.buffer.buffered;
    const time = this.video.currentTime;
    if (ranges.length && time - ranges.start(0) > 40) {
      await this.update(() => this.buffer.remove(0, time - 20));
    }
  }

  append(data) {
    return this.update(() => this.buffer.appendBuffer(data));
  }

  update(action) {
    return new Promise((resolve, reject) => {
      this.buffer.addEventListener('updateend', resolve, { once: true });
      this.buffer.addEventListener('error', reject, { once: true });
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
    return parseM3u8(await response.text(), response.url);
  }

  async getBytes(url, duration = 0) {
    const controller = new AbortController();
    this.controller = controller;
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
        if (bytes < total && this.abandon?.(bytes, total, elapsed())) {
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
