const crypto = require('node:crypto');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(data, opcode = 2) {
  const n = data.length;
  const head = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10);
  head[0] = 0x80 | opcode;
  if (n < 126) head[1] = n;
  else if (n < 65536) {
    head[1] = 126;
    head.writeUInt16BE(n, 2);
  } else {
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(n), 2);
  }
  return Buffer.concat([head, data]);
}

function readFrame(b) {
  if (b.length < 2) return null;
  let len = b[1] & 127;
  let at = 2;
  if (len === 126) {
    if (b.length < 4) return null;
    len = b.readUInt16BE(2);
    at = 4;
  } else if (len === 127) {
    if (b.length < 10) return null;
    len = Number(b.readBigUInt64BE(2));
    at = 10;
  }
  if (!(b[1] & 0x80) || len > 1e6) return { opcode: 8, size: b.length };
  if (b.length < at + 4 + len) return null;
  const mask = b.subarray(at, at + 4);
  const payload = Buffer.from(b.subarray(at + 4, at + 4 + len));
  for (let i = 0; i < len; i++) payload[i] ^= mask[i & 3];
  return { opcode: b[0] & 15, payload, size: at + 4 + len };
}

function accept(req, socket, room) {
  const key = req.headers['sec-websocket-key'];
  const ok = key && /websocket/i.test(req.headers.upgrade || '');
  if (!ok || !room) {
    socket.end(`HTTP/1.1 ${ok ? '503 Busy' : '400 Bad Request'}\r\n\r\n`);
    return false;
  }
  const answer = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
    + `Sec-WebSocket-Accept: ${answer}\r\n\r\n`);
  return true;
}

module.exports = { accept, frame, readFrame };
