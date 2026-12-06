const enc = new TextEncoder();
const dec = new TextDecoder();
const u24 = (b, i) => (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const be32 = (n) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];

export function amfEncode(values) {
  const out = [];
  const str = (s) => {
    const b = enc.encode(s);
    out.push(b.length >> 8, b.length & 255, ...b);
  };
  const put = (v) => {
    if (v === null || v === undefined) out.push(5);
    else if (typeof v === 'boolean') out.push(1, v ? 1 : 0);
    else if (typeof v === 'string') {
      out.push(2);
      str(v);
    } else if (typeof v === 'number') {
      const view = new DataView(new ArrayBuffer(8));
      view.setFloat64(0, v);
      out.push(0, ...new Uint8Array(view.buffer));
    } else {
      out.push(3);
      for (const [k, x] of Object.entries(v)) {
        str(k);
        put(x);
      }
      out.push(0, 0, 9);
    }
  };
  values.forEach(put);
  return new Uint8Array(out);
}

export function amfDecode(b) {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let at = 0;
  const text = (n) => dec.decode(b.subarray(at, (at += n)));
  const key = () => text(view.getUint16((at += 2) - 2));
  const props = () => {
    const o = {};
    for (;;) {
      const k = key();
      if (!k && b[at] === 9) {
        at++;
        return o;
      }
      o[k] = get();
    }
  };
  const get = () => {
    const type = b[at++];
    if (type === 0) return view.getFloat64((at += 8) - 8);
    if (type === 1) return b[at++] !== 0;
    if (type === 2) return key();
    if (type === 3) return props();
    if (type === 8) {
      at += 4;
      return props();
    }
    if (type === 10) {
      const n = view.getUint32((at += 4) - 4);
      return Array.from({ length: n }, () => get());
    }
    if (type === 11) return view.getFloat64((at += 10) - 10);
    if (type === 12) return text(view.getUint32((at += 4) - 4));
    if (type !== 5 && type !== 6) at = b.length;
    return null;
  };
  const values = [];
  while (at < b.length) values.push(get());
  return values;
}

export class Rtmp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.ws.binaryType = 'arraybuffer';
    this.buf = new Uint8Array(0);
    this.ready = false;
    this.inChunk = 128;
    this.outChunk = 128;
    this.chunks = [];
    this.received = 0;
    this.acked = 0;
    this.window = 2500000;
    this.txn = 1;
    this.calls = new Map();
    this.onmedia = () => {};
    this.ondata = () => {};
    this.onstatus = () => {};
    this.onclose = () => {};
    this.opened = new Promise((resolve, reject) => {
      this.ws.onopen = () => {
        const c1 = new Uint8Array(1537);
        c1[0] = 3;
        crypto.getRandomValues(c1.subarray(9));
        this.ws.send(c1);
        this.shaken = resolve;
      };
      this.ws.onerror = () => reject(new Error('bridge'));
    });
    this.ws.onmessage = (event) => this.receive(new Uint8Array(event.data));
    this.ws.onclose = () => {
      for (const { reject } of this.calls.values()) reject(new Error('closed'));
      this.onclose();
    };
  }

  receive(data) {
    const all = new Uint8Array(this.buf.length + data.length);
    all.set(this.buf);
    all.set(data, this.buf.length);
    this.buf = all;
    this.received += data.length;
    if (this.received - this.acked >= this.window) {
      this.acked = this.received;
      this.send(2, 3, 0, new Uint8Array(be32(this.received >>> 0)));
    }
    if (!this.ready) {
      if (this.buf.length < 3073) return;
      this.ws.send(this.buf.slice(1, 1537));
      this.buf = this.buf.slice(3073);
      this.ready = true;
      this.send(2, 1, 0, new Uint8Array(be32(4096)));
      this.outChunk = 4096;
      this.shaken();
    }
    this.parse();
  }

  parse() {
    const b = this.buf;
    let at = 0;
    while (at < b.length) {
      let p = at;
      const fmt = b[p] >> 6;
      let csid = b[p++] & 63;
      if (p + (csid < 2 ? csid + 1 : 0) > b.length) break;
      if (csid === 0) csid = 64 + b[p++];
      else if (csid === 1) csid = 64 + b[p++] + b[p++] * 256;
      const s = (this.chunks[csid] ||= { ts: 0, len: 0, type: 0, sid: 0, ext: false, got: 0, body: null });
      const size = [11, 7, 3, 0][fmt];
      if (p + size > b.length) break;
      let time = 0;
      let { len, type, sid } = s;
      if (fmt < 3) time = u24(b, p);
      if (fmt < 2) {
        len = u24(b, p + 3);
        type = b[p + 6];
      }
      if (fmt === 0) sid = b[p + 7] | (b[p + 8] << 8) | (b[p + 9] << 16) | (b[p + 10] << 24);
      p += size;
      const ext = fmt < 3 ? time === 0xffffff : s.ext;
      if (ext) {
        if (p + 4 > b.length) break;
        time = u32(b, p);
        p += 4;
      }
      const fresh = s.got === 0;
      const n = Math.min(this.inChunk, (fresh ? len : s.len) - s.got);
      if (p + n > b.length) break;
      if (fresh) {
        Object.assign(s, { len, type, sid, ext, body: new Uint8Array(len) });
        if (fmt === 0) s.ts = time;
        else if (fmt < 3) s.ts += time;
      }
      s.body.set(b.subarray(p, p + n), s.got);
      s.got += n;
      at = p + n;
      if (s.got === s.len) {
        s.got = 0;
        this.message(s.type, s.ts >>> 0, s.body);
      }
    }
    this.buf = b.slice(at);
  }

  message(type, ts, body) {
    if (type === 1) this.inChunk = u32(body, 0) & 0x7fffffff;
    else if (type === 5) this.window = u32(body, 0);
    else if (type === 4 && body[1] === 6) this.send(2, 4, 0, new Uint8Array([0, 7, ...body.subarray(2, 6)]));
    else if (type === 8 || type === 9) this.onmedia(type, ts, body);
    else if (type === 22) this.aggregate(ts, body);
    else if (type === 18) this.ondata(amfDecode(body));
    else if (type === 20) this.command(amfDecode(body));
  }

  aggregate(ts, body) {
    let first = -1;
    for (let at = 0; at + 11 <= body.length;) {
      const size = u24(body, at + 1);
      const time = (u24(body, at + 4) | (body[at + 7] << 24)) >>> 0;
      if (first < 0) first = time;
      this.message(body[at], ts + time - first, body.subarray(at + 11, at + 11 + size));
      at += 11 + size + 4;
    }
  }

  command([name, txn, , info]) {
    const call = this.calls.get(txn);
    if (name === '_result' && call) call.resolve(info);
    if (name === '_error' && call) call.reject(new Error(info?.code || 'error'));
    if (name === 'onStatus') this.onstatus(info?.code || '', info);
    this.calls.delete(txn);
  }

  send(csid, type, sid, payload) {
    const n = payload.length;
    const out = [csid, 0, 0, 0, n >> 16, (n >> 8) & 255, n & 255, type,
      sid & 255, (sid >> 8) & 255, (sid >> 16) & 255, sid >>> 24];
    for (let at = 0; at < n; at += this.outChunk) {
      if (at) out.push(0xc0 | csid);
      out.push(...payload.subarray(at, at + this.outChunk));
    }
    this.ws.send(new Uint8Array(out));
  }

  call(name, args, sid = 0, csid = 3) {
    const txn = sid ? 0 : ++this.txn;
    this.send(csid, 20, sid, amfEncode([name, txn, ...args]));
    if (!txn) return Promise.resolve();
    return new Promise((resolve, reject) => this.calls.set(txn, { resolve, reject }));
  }

  async connect(app, tcUrl) {
    await this.opened;
    return this.call('connect', [{ app, tcUrl, flashVer: 'LNX 9,0,124,2', fpad: false, capabilities: 15,
      audioCodecs: 3191, videoCodecs: 252, videoFunction: 1, objectEncoding: 0 }]);
  }

  async play(name, bufferMs, start = -2) {
    this.sid = await this.call('createStream', [null]);
    this.send(2, 4, 0, new Uint8Array([0, 3, ...be32(this.sid), ...be32(bufferMs)]));
    return this.call('play', [null, name, start], this.sid, 8);
  }

  seek(ms) {
    return this.call('seek', [null, ms], this.sid, 8);
  }

  pause(on, ms) {
    return this.call('pause', [null, on, ms], this.sid, 8);
  }

  close() {
    this.onclose = () => {};
    this.ws.close();
  }
}
