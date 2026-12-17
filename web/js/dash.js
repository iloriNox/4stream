const seconds = (text) => {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(text || '');
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
};

function parseTrack(set, baseUrl, origin) {
  const rep = set.querySelector('Representation');
  const template = rep.querySelector('SegmentTemplate') || set.querySelector('SegmentTemplate');
  const scale = Number(template.getAttribute('timescale') || 1);
  const fill = (name, number) => {
    const file = template.getAttribute(name)
      .replace('$RepresentationID$', rep.getAttribute('id'))
      .replace(/\$Number(?:%0(\d+)d)?\$/, (_, width) => String(number).padStart(Number(width || 0), '0'));
    return new URL(file, baseUrl).href;
  };

  const segments = [];
  let sn = Number(template.getAttribute('startNumber') || 1);
  let t = 0;
  for (const s of template.querySelectorAll('S')) {
    if (s.hasAttribute('t')) t = Number(s.getAttribute('t'));
    const d = Number(s.getAttribute('d'));
    for (let r = Number(s.getAttribute('r') || 0); r >= 0; r--) {
      const start = t / scale;
      segments.push({ url: fill('media', sn), sn, start, duration: d / scale, pdt: origin && origin + start * 1000 });
      t += d;
      sn++;
    }
  }

  const mime = rep.getAttribute('mimeType') || set.getAttribute('mimeType');
  return {
    init: fill('initialization', 0),
    type: `${mime}; codecs="${rep.getAttribute('codecs')}"`,
    width: Number(rep.getAttribute('width') || 0),
    height: Number(rep.getAttribute('height') || 0),
    bandwidth: Number(rep.getAttribute('bandwidth') || 0),
    segments,
  };
}

export function parseMpd(text, baseUrl) {
  const mpd = new DOMParser().parseFromString(text, 'application/xml').documentElement;
  const period = mpd.querySelector('Period');
  const origin = Date.parse(mpd.getAttribute('availabilityStartTime')) + seconds(period.getAttribute('start')) * 1000;
  const tracks = [...period.querySelectorAll('AdaptationSet')].map((set) => parseTrack(set, baseUrl, origin || 0));
  tracks.sort((a, b) => b.height - a.height);
  return {
    variants: [],
    live: mpd.getAttribute('type') === 'dynamic',
    target: seconds(mpd.getAttribute('minimumUpdatePeriod')) || 2,
    width: tracks[0].width,
    height: tracks[0].height,
    bandwidth: tracks.reduce((sum, track) => sum + track.bandwidth, 0),
    tracks,
  };
}
