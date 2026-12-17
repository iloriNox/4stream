const TIERS = [144, 240, 360, 480, 720, 1080, 1440, 2160, 4320];

export function tierOf(width, height) {
  if (!height) return 0;
  const w = width || (height * 16) / 9;
  const box = (t) => (height > w ? [t, (t * 16) / 9] : [(t * 16) / 9, t]);
  return TIERS.find((t) => w <= box(t)[0] * 1.02 && height <= box(t)[1] * 1.02) || Math.min(w, height);
}

export function parseM3u8(text, baseUrl) {
  const playlist = { variants: [], target: 4, live: true };
  const track = { init: null, segments: [] };
  let sequence = 0;
  let duration = 0;
  let pdt = 0;
  let variant = null;

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      variant = parseAttributes(line.slice(18));
    } else if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      playlist.target = Number(line.slice(22));
    } else if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      sequence = Number(line.slice(22));
    } else if (line.startsWith('#EXT-X-MAP:')) {
      track.init = new URL(parseAttributes(line.slice(11)).URI, baseUrl).href;
    } else if (line.startsWith('#EXT-X-PROGRAM-DATE-TIME:')) {
      pdt = Date.parse(line.slice(25).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    } else if (line.startsWith('#EXTINF:')) {
      duration = parseFloat(line.slice(8));
    } else if (line === '#EXT-X-ENDLIST') {
      playlist.live = false;
    } else if (!line.startsWith('#')) {
      const url = new URL(line, baseUrl).href;
      if (variant) {
        playlist.variants.push({
          url,
          bandwidth: Number(variant.BANDWIDTH),
          width: Number((variant.RESOLUTION || '0x0').split('x')[0]),
          height: Number((variant.RESOLUTION || 'x0').split('x')[1]),
        });
        variant = null;
      } else {
        track.segments.push({ url, duration, pdt, sn: sequence + track.segments.length });
        pdt = 0;
      }
    }
  }

  let start = 0;
  for (const segment of track.segments) {
    segment.start = start;
    start += segment.duration;
  }
  playlist.tracks = [track];
  return playlist;
}

function parseAttributes(text) {
  const result = {};
  for (const match of text.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)) {
    result[match[1]] = match[2].replace(/"/g, '');
  }
  return result;
}
