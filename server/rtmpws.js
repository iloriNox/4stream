const net = require('node:net');
const { ipOf } = require('./http.js');
const { accept, frame, readFrame } = require('./ws.js');
const log = require('./logger.js');

const MAX = 100;
let open = 0;

function bridge(req, socket) {
  if (!accept(req, socket, open < MAX)) return;
  open++;
  const ip = ipOf(req);
  const started = Date.now();
  const tcp = net.connect(1935, '127.0.0.1');
  let rest = Buffer.alloc(0);
  let bytes = 0;
  let done = false;

  const finish = () => {
    if (done) return;
    done = true;
    open--;
    tcp.destroy();
    if (!socket.destroyed) socket.end(frame(Buffer.alloc(0), 8));
    log.info('rtmpws.close', { ip, seconds: Math.round((Date.now() - started) / 1000), bytes });
  };

  tcp.on('data', (data) => {
    bytes += data.length;
    if (!socket.write(frame(data))) tcp.pause();
  });
  socket.on('drain', () => tcp.resume());
  socket.on('data', (data) => {
    rest = Buffer.concat([rest, data]);
    for (let f = readFrame(rest); f; f = readFrame(rest)) {
      rest = rest.subarray(f.size);
      if (f.opcode === 8) return finish();
      if (f.opcode === 9) socket.write(frame(f.payload, 10));
      if (f.opcode === 0 || f.opcode === 2) tcp.write(f.payload);
    }
  });
  tcp.on('close', finish);
  socket.on('close', finish);
  tcp.on('error', () => {});
  socket.on('error', () => {});
  log.info('rtmpws.open', { ip });
}

module.exports = { bridge };
