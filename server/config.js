const fs = require('node:fs');
const crypto = require('node:crypto');

const FILE = '/etc/streamhub/config.json';

const readConfig = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));

function writeConfig(config) {
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(`${FILE}.tmp`, FILE);
}

function fillKeys() {
  const config = readConfig();
  for (const c of config.channels) c.key ||= crypto.randomBytes(12).toString('hex');
  config.srt = { port: 9000, latencyMs: 200, channel: 'main', ...config.srt };
  config.srt.passphrase ||= crypto.randomBytes(8).toString('hex');
  writeConfig(config);
}

if (require.main === module) fillKeys();

module.exports = { readConfig, writeConfig };
