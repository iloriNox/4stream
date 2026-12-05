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

export class Player extends EventTarget {
  constructor(video) {
    super();
    this.video = video;
    this.session = 0;
    this.maxBuffer = 30;
    this.bandwidth = 0;
    video.addEventListener('seeking', () => this.onSeeking());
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
    this.mediaUrl = main.variants.length ? main.variants[0].url : url;
    this.playlist = main.variants.length ? await this.getPlaylist(this.mediaUrl) : main;
    if (live && !this.playlist.live) throw new Error('offline');

    const source = new MediaSource();
    this.video.src = URL.createObjectURL(source);
    await new Promise((resolve) => source.addEventListener('sourceopen', resolve, { once: true }));
    if (session !== this.session) return;

    const segments = this.playlist.segments;
    const last = segments[segments.length - 1];
    if (!this.playlist.live) source.duration = last.start + last.duration;

    const init = await this.getBytes(this.playlist.init);
    this.source = source;
    this.buffer = source.addSourceBuffer(`video/mp4; codecs="${codecsOf(init)}"`);
    await this.append(init);

    const first = this.playlist.live ? Math.max(0, segments.length - 3) : 0;
    this.nextSn = segments[first].sn;
    this.started = false;
    this.run(session);
  }

  stop() {
    this.session++;
    this.controller?.abort();
  }

  async run(session) {
    let refreshed = Date.now();

    while (session === this.session) {
      const playlist = this.playlist;

      if (playlist.live && Date.now() - refreshed > playlist.target * 1000) {
        try {
          this.playlist = await this.getPlaylist(this.mediaUrl);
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
        const data = await this.getBytes(segment.url, true);
        if (session !== this.session) return;
        await this.append(data);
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

  async getPlaylist(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseM3u8(await response.text(), response.url);
  }

  async getBytes(url, measure = false) {
    this.controller = new AbortController();
    const started = performance.now();
    const response = await fetch(url, { signal: this.controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.arrayBuffer();
    if (measure) {
      const seconds = (performance.now() - started) / 1000;
      this.bandwidth = (data.byteLength * 8) / seconds;
      this.emit('segment', { bytes: data.byteLength, seconds, bandwidth: this.bandwidth });
    }
    return data;
  }
}
