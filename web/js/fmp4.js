const be = (n, bytes) => Array.from({ length: bytes }, (_, i) => Math.floor(n / 256 ** (bytes - 1 - i)) & 255);
const text = (s) => [...s].map((c) => c.charCodeAt(0));
const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap((n) => be(n, 4));

function box(type, ...parts) {
  const body = parts.flatMap((p) => (p instanceof Uint8Array ? [...p] : p));
  return [...be(body.length + 8, 4), ...text(type), ...body];
}

const full = (type, version, flags, ...parts) => box(type, [version, ...be(flags, 3)], ...parts);

function sampleEntry(t) {
  if (t.kind === 'video') {
    return box('avc1', new Array(6).fill(0), be(1, 2), new Array(16).fill(0), be(t.width, 2), be(t.height, 2),
      be(0x00480000, 4), be(0x00480000, 4), be(0, 4), be(1, 2), new Array(32).fill(0), be(0x18, 2), [255, 255],
      box('avcC', t.config));
  }
  const asc = [...t.config];
  const dsi = [5, asc.length, ...asc];
  const dcd = [4, 13 + dsi.length, 0x40, 0x15, 0, 0, 0, ...be(0, 4), ...be(0, 4), ...dsi];
  const es = [3, 3 + dcd.length + 3, 0, 2, 0, ...dcd, 6, 1, 2];
  return box('mp4a', new Array(6).fill(0), be(1, 2), new Array(8).fill(0), be(t.channels, 2), be(16, 2),
    be(0, 4), be(t.rate * 65536, 4), full('esds', 0, 0, es));
}

function trak(t) {
  const video = t.kind === 'video';
  return box('trak',
    full('tkhd', 0, 3, be(0, 8), be(t.id, 4), be(0, 20), be(video ? 0 : 0x0100, 2), be(0, 2), MATRIX,
      be(video ? t.width * 65536 : 0, 4), be(video ? t.height * 65536 : 0, 4)),
    box('mdia',
      full('mdhd', 0, 0, be(0, 8), be(1000, 4), be(0, 4), be(0x55c4, 2), be(0, 2)),
      full('hdlr', 0, 0, be(0, 4), text(video ? 'vide' : 'soun'), be(0, 12), text(video ? 'Video' : 'Audio'), [0]),
      box('minf',
        video ? full('vmhd', 0, 1, be(0, 8)) : full('smhd', 0, 0, be(0, 4)),
        box('dinf', full('dref', 0, 0, be(1, 4), full('url ', 0, 1))),
        box('stbl', full('stsd', 0, 0, be(1, 4), sampleEntry(t)), full('stts', 0, 0, be(0, 4)),
          full('stsc', 0, 0, be(0, 4)), full('stsz', 0, 0, be(0, 8)), full('stco', 0, 0, be(0, 4))))));
}

export function initSegment(tracks) {
  return new Uint8Array([
    ...box('ftyp', text('isom'), be(512, 4), text('isomiso6avc1mp41')),
    ...box('moov',
      full('mvhd', 0, 0, be(0, 8), be(1000, 4), be(0, 4), be(0x00010000, 4), be(0x0100, 2), be(0, 10), MATRIX,
        be(0, 24), be(0xffffffff, 4)),
      ...tracks.map(trak),
      box('mvex', ...tracks.map((t) => full('trex', 0, 0, be(t.id, 4), be(1, 4), be(0, 12))))),
  ]);
}

const flags = (s) => (s.key ? 0x02000000 : 0x01010000);

function moof(seq, tracks, offsets) {
  return box('moof', full('mfhd', 0, 0, be(seq, 4)), ...tracks.map((t, i) => box('traf',
    full('tfhd', 0, 0x020000, be(t.id, 4)),
    full('tfdt', 1, 0, be(t.samples[0].dts, 8)),
    full('trun', 1, 0xf01, be(t.samples.length, 4), be(offsets[i], 4),
      ...t.samples.map((s) => [...be(s.duration, 4), ...be(s.data.length, 4), ...be(flags(s), 4),
        ...be(s.cto >>> 0, 4)])))));
}

export function mediaSegment(seq, tracks) {
  const sizes = tracks.map((t) => t.samples.reduce((n, s) => n + s.data.length, 0));
  const head = moof(seq, tracks, tracks.map(() => 0)).length + 8;
  const offsets = sizes.map((_, i) => head + sizes.slice(0, i).reduce((a, b) => a + b, 0));
  const top = moof(seq, tracks, offsets);
  const total = sizes.reduce((a, b) => a + b, 0);
  const out = new Uint8Array(top.length + 8 + total);
  out.set(top);
  out.set([...be(total + 8, 4), ...text('mdat')], top.length);
  let at = top.length + 8;
  for (const t of tracks) {
    for (const s of t.samples) {
      out.set(s.data, at);
      at += s.data.length;
    }
  }
  return out;
}
