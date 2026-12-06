const fs = require('node:fs');

const FILE = '/var/log/streamhub/app.log';
let out = null;

function write(level, event, fields = {}) {
  const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...fields });
  out ||= fs.createWriteStream(FILE, { flags: 'a' }).on('error', () => {});
  out.write(`${line}\n`);
  (level === 'error' ? console.error : console.log)(line);
}

module.exports = {
  info: (event, fields) => write('info', event, fields),
  warn: (event, fields) => write('warn', event, fields),
  error: (event, fields) => write('error', event, fields),
};
