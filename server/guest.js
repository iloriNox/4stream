const crypto = require('node:crypto');
const { fail, readJson } = require('./http.js');
const vod = require('./vod.js');

const LIMITS = { file: 4e9, count: 5, bytes: 4e9 };
const ALL_GUESTS = 1e10;
const sum = (list) => list.reduce((n, v) => n + (v.bytes || 0), 0);

function guestOf(req) {
  const id = String(req.headers['x-guest-id'] || '');
  if (!/^[0-9a-f]{32}$/.test(id)) throw fail(400, 'Reload the page and try again.');
  return crypto.createHash('sha256').update(id).digest('hex').slice(0, 24);
}

function usage(guest) {
  const all = vod.listAll().filter((v) => v.guest);
  const videos = all.filter((v) => v.guest === guest);
  return { all: sum(all), videos, count: videos.length, bytes: sum(videos) };
}

const check = (guest) => (total) => {
  const u = usage(guest);
  if (u.count >= LIMITS.count) throw fail(403, 'You can keep 5 videos. Delete one to upload another.');
  if (u.bytes + total > LIMITS.bytes) {
    throw fail(413, `You have ${Math.floor((LIMITS.bytes - u.bytes) / 1e6)} MB left of ${LIMITS.bytes / 1e9} GB. Delete a video or pick a `
      + 'smaller file.');
  }
  if (u.all + total > ALL_GUESTS) throw fail(507, 'Guest uploads are full right now. Try again later.');
};

function me(guest) {
  const { videos, count, bytes } = usage(guest);
  return { videos: videos.map(({ guest: _, ...v }) => v), count, bytes, limits: LIMITS };
}

async function own(guest, req) {
  const body = await readJson(req);
  if (!usage(guest).videos.some((v) => v.id === body.id)) throw fail(404, 'This video was not uploaded here');
  return body;
}

const routes = {
  'GET /api/guest/me': (guest) => me(guest),
  'POST /api/guest/upload': (guest, req, url) => vod.upload(req, url.searchParams.get('name'),
    { limit: LIMITS.file, guest, check: check(guest) }),
  'POST /api/guest/videos/rename': async (guest, req) => vod.rename(await own(guest, req)),
  'POST /api/guest/videos/delete': async (guest, req) => vod.removeVod(await own(guest, req)),
};

async function handle(req, res, url) {
  const route = routes[`${req.method} ${url.pathname}`];
  if (!route) throw fail(404, 'Not found');
  return route(guestOf(req), req, url);
}

module.exports = { handle };
