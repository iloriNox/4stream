import { Rtmp } from '../web/js/rtmp.js';

const [url, app, name] = process.argv.slice(2);
setTimeout(() => process.exit(1), 15000);
const seen = { meta: false, video: 0, audio: 0, key: false, first: -1, last: -1 };
const rtmp = new Rtmp(url);
rtmp.ondata = ([kind]) => (seen.meta ||= kind === 'onMetaData');
rtmp.onmedia = (type, ts, d) => {
  if (type === 8) return seen.audio++;
  seen.video++;
  seen.key ||= d[0] >> 4 === 1 && d[1] === 1;
  if (seen.first < 0) seen.first = ts;
  seen.last = ts;
};
await rtmp.connect(app, `rtmp://localhost/${app}`);
await rtmp.play(name, 3000, 0);
await new Promise((resolve) => setTimeout(resolve, 4000));
rtmp.close();
console.log(JSON.stringify(seen));
process.exit(seen.meta && seen.key && seen.audio && seen.last > seen.first ? 0 : 1);
