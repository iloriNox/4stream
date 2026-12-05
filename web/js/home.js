import { guard } from './health.js';
import { loadHistory } from './history.js';
import { startSky } from './sky.js';
import { $, card, clock, getJson, item, liveThumb, reveal, thumbOf, vodCard, vodTitle } from './ui.js';

startSky($('sky'));

const liveCard = (s) => card({
  href: `watch.html?c=${encodeURIComponent(s.name)}`,
  title: `Channel ${s.name}`,
  meta: `${s.height}p · ${s.watching} watching · live for ${clock(s.timeMs / 1000)}`,
  image: liveThumb(s.name),
  live: true,
});

function feature(show) {
  $('kicker').textContent = show?.live ? 'Live tonight' : 'Now showing';
  $('window').href = show ? show.href : 'library.html';
  $('hero-play').href = show ? show.href : 'library.html';
  $('hero-play').querySelector('span').textContent = show ? (show.live ? 'Watch live' : 'Play now') : 'Browse videos';
  $('window-live').hidden = !show?.live;
  $('window-empty').hidden = Boolean(show);
  $('window-img').hidden = !show;
  $('window-title').textContent = show ? show.title : 'StreamHub';
  $('window-meta').textContent = show ? show.meta : '';
  if (!show) return;
  $('window-img').src = show.image;
  $('backdrop').style.backgroundImage = `url("${show.image}")`;
}

function showContinue() {
  const list = loadHistory().filter((h) => h.pos > 10 && h.pos < h.dur - 10).slice(0, 4);
  $('continue-row').hidden = list.length === 0;
  $('continue-list').replaceChildren(...list.map((h) => item(card({
    href: `watch.html?v=${encodeURIComponent(h.id)}`,
    title: h.title,
    meta: `Resume at ${clock(h.pos)} of ${clock(h.dur)}`,
    image: thumbOf(h.id),
    progress: h.pos / h.dur,
  }))));
}

let videos = [];
async function refresh() {
  const [stats, vods] = await Promise.all([getJson('/api/stats'), getJson('/api/vod')]);
  const live = stats.streams.filter((s) => s.ready);
  $('live-list').replaceChildren(...live.map((s) => item(liveCard(s))));
  $('live-empty').hidden = live.length > 0;
  const ready = vods.filter((v) => v.status === 'ready');
  if (ready.map((v) => v.id).join() !== videos.map((v) => v.id).join()) {
    videos = ready;
    $('recent-list').replaceChildren(...ready.slice(0, 8).map((v) => item(vodCard(v))));
    reveal($('recent-list').children);
    $('recent-empty').hidden = ready.length > 0;
  }
  const first = live[0];
  const latest = ready[0];
  if (first) {
    feature({ live: true, href: `watch.html?c=${first.name}`, title: `Channel ${first.name}`,
      meta: `${first.watching} watching · ${first.height}p`, image: liveThumb(first.name) });
  } else if (latest) {
    feature({ href: `watch.html?v=vod-${latest.id}`, title: vodTitle(latest),
      meta: `${clock(latest.duration)} · ${latest.source === 'live' ? 'Live recording' : 'Upload'}`,
      image: thumbOf(`vod-${latest.id}`) });
  } else {
    feature(null);
  }
}

showContinue();
guard(() => {
  refresh();
  setInterval(() => refresh().catch(() => {}), 10000);
});
