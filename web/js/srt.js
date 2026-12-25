import { amfDecode } from './rtmp.js';

export class SrtLink {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.ws.binaryType = 'arraybuffer';
    this.onmedia = () => {};
    this.ondata = () => {};
    this.onclose = () => {};
    this.opened = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = () => reject(new Error('bridge'));
    });
    this.ws.onmessage = (event) => this.tag(new Uint8Array(event.data));
    this.ws.onclose = () => this.onclose();
  }

  tag(b) {
    const ts = ((b[7] << 24) | (b[4] << 16) | (b[5] << 8) | b[6]) >>> 0;
    const body = b.subarray(11);
    if (b[0] === 18) this.ondata(amfDecode(body));
    else this.onmedia(b[0], ts, body);
  }

  connect() {
    return this.opened;
  }

  play() {}

  close() {
    this.onclose = () => {};
    this.ws.close();
  }
}
