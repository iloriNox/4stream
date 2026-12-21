import { $, toast } from './ui.js';

export function drawQR(box, text) {
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

export function larixLink(host, key, srtPass, srtPort = 9000) {
  const e = encodeURIComponent;
  let link = 'larix://set/v1'
    + `?conn[][url]=${e(`rtmp://${host}:1935/live/${key}`)}&conn[][name]=${e('4Stream RTMP')}&conn[][overwrite]=on`;
  if (srtPass) {
    link += `&conn[][url]=${e(`srt://${host}:${srtPort}`)}&conn[][name]=${e('4Stream SRT')}&conn[][active]=off`
      + `&conn[][srtmode]=c&conn[][srtlatency]=200&conn[][srtpass]=${e(srtPass)}&conn[][srtpbkl]=16`;
  }
  return `${link}&enc[vid][res]=1280x720&enc[vid][fps]=30&enc[vid][keyframe]=2`;
}

export async function copy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast('Copy failed, select the text instead');
  }
}

export function setupShare(rtmpUrl) {
  const dialog = $('share-dialog');
  const open = () => {
    $('share-url').value = location.href;
    $('rtmp-url').value = rtmpUrl;
    drawQR($('qr'), location.href);
    dialog.showModal();
  };
  $('share').addEventListener('click', open);
  $('qr-btn').addEventListener('click', open);
  $('copy-url').addEventListener('click', () => copy(location.href, 'Link'));
  $('copy-rtmp').addEventListener('click', () => copy(rtmpUrl, 'RTMP link'));
  $('native-share').hidden = !navigator.share;
  $('native-share').addEventListener('click', () => {
    navigator.share({ title: document.title, url: location.href }).catch(() => {});
  });
}
