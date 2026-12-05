import { ORIGIN } from '../config.js';
import { guard } from './health.js';

const $ = (id) => document.getElementById(id);
const mbps = (bps) => `${(bps / 1e6).toFixed(2)} Mbps`;
const gb = (used, total) => `${(used / 1e9).toFixed(1)} / ${(total / 1e9).toFixed(1)} GB`;
const clock = (ms) => new Date(ms).toISOString().slice(11, 19);

function row(s) {
  const tr = document.createElement('tr');
  const cells = [s.name, `${s.width}x${s.height}`, s.fps, s.codec,
    mbps(s.bwIn), clock(s.timeMs), s.clients, s.viewers, s.watching];
  for (const value of cells) {
    const td = document.createElement('td');
    td.textContent = value;
    tr.append(td);
  }
  return tr;
}

async function refresh() {
  try {
    const stats = await (await fetch(`${ORIGIN}/api/stats`, { cache: 'no-store' })).json();
    const host = stats.host;
    if ('cpu' in host) {
      $('cpu').textContent = `${host.cpu} %`;
      $('mem').textContent = gb(host.memUsed, host.memTotal);
      $('rx').textContent = mbps(host.rxBps);
      $('tx').textContent = mbps(host.txBps);
      $('disk').textContent = gb(host.diskFree, host.diskTotal);
    }
    $('rows').replaceChildren(...stats.streams.map(row));
    $('empty').hidden = stats.streams.length > 0;
    $('relays').textContent = stats.relays.length ? `Running: ${stats.relays.join(', ')}` : 'No relay running.';
    $('updated').textContent = `Updated ${new Date(stats.at).toLocaleTimeString()} · every 2 s`;
  } catch {
    $('updated').textContent = 'Server not reachable.';
  }
}

guard(() => {
  refresh();
  setInterval(refresh, 2000);
});
