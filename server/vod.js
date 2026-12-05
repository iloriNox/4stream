const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { ladderArgs } = require('./ladder.js');

function transcodeVod(input, id) {
  const out = `/srv/streamhub/hls/${id}`;
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', ladderArgs(input, out, { live: false }), { stdio: 'inherit' });
    proc.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))));
  });
}

if (require.main === module) {
  transcodeVod(process.argv[2], process.argv[3]).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { transcodeVod };
