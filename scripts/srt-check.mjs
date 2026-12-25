import { SrtLink } from '../web/js/srt.js';

const [url] = process.argv.slice(2);
setTimeout(() => process.exit(1), 15000);
const seen = { avc: false, key: false, video: 0, audio: 0, first: -1, last: -1 };
const link = new SrtLink(url);
link.onmedia = (type, ts, d) => {
  if (type === 8) return seen.audio++;
  if (d[1] === 0) return (seen.avc = true);
  if (!seen.video++) seen.key = d[0] >> 4 === 1;
  if (seen.first < 0) seen.first = ts;
  seen.last = ts;
};
await link.connect();
while (seen.last - seen.first < 2000 || !seen.audio) await new Promise((resolve) => setTimeout(resolve, 100));
link.close();
console.log(JSON.stringify(seen));
process.exit(seen.avc && seen.key ? 0 : 1);
