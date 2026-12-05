import { ORIGIN } from '../config.js';
import { drawQR, larixLink } from './share.js';
import { $, clock, setIcon } from './ui.js';

const key = $('key');
const types = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
let stream = null;
let rec = null;
let queue = [];
let seq = 0;
let sent = 0;
let began = 0;
let timer = 0;
let sending = false;
let ending = false;

const NEED_HTTPS = 'Camera and screen need HTTPS. Open this page on the https:// link.';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const source = () => document.querySelector('input[name="source"]:checked').value;
const target = () => `${ORIGIN}/api/ingest/${encodeURIComponent(key.value.trim())}`;

function say(text, kind = '') {
  $('msg').textContent = text;
  $('msg').dataset.kind = kind;
}

function onAir(on) {
  $('go').hidden = on;
  $('stop').hidden = !on;
  $('on-air').hidden = !on;
  key.disabled = on;
  for (const input of document.querySelectorAll('input[name="source"]')) input.disabled = on;
}

function tick() {
  $('s-time').textContent = clock((Date.now() - began) / 1000);
  $('s-chunks').textContent = seq;
  $('s-bytes').textContent = `${(sent / 1e6).toFixed(1)} MB`;
}

function capture(kind) {
  if (kind === 'screen') return navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  return navigator.mediaDevices.getUserMedia({
    video: { width: 1280, height: 720, frameRate: 30, facingMode: kind },
    audio: true,
  });
}

function halt(text) {
  queue = [];
  stop();
  say(text, 'error');
}

async function pump() {
  if (sending) return;
  if (!queue.length) {
    if (ending) fetch(`${target()}/stop`, { method: 'POST' }).catch(() => {});
    ending = false;
    return;
  }
  sending = true;
  try {
    const response = await fetch(`${target()}?seq=${seq}`, { method: 'POST', body: queue[0] });
    if (response.status === 403) halt('Wrong stream key. Check it and try again.');
    else if (response.status === 409) halt('The server stopped this stream. The channel may be live from elsewhere.');
    else if (!response.ok) throw new Error(`HTTP ${response.status}`);
    else {
      const { channel } = await response.json();
      if (seq === 0) {
        $('watch-link').href = `watch.html?c=${encodeURIComponent(channel)}`;
        $('watch-link').hidden = false;
        say(`Live on channel ${channel}. Viewers see you in about 10 seconds.`, 'ok');
      }
      sent += queue.shift().size;
      seq++;
      $('s-net').textContent = 'Good';
    }
  } catch (err) {
    $('s-net').textContent = 'Retrying';
    say(`Network problem, retrying: ${err.message}`, 'error');
    await wait(1000);
  }
  sending = false;
  pump();
}

async function goLive(event) {
  event.preventDefault();
  if (!navigator.mediaDevices) return say(NEED_HTTPS, 'error');
  try {
    stream = await capture(source());
  } catch (err) {
    return say(`Could not open the ${source() === 'screen' ? 'screen' : 'camera'}: ${err.message}`, 'error');
  }
  const type = types.find((t) => MediaRecorder.isTypeSupported(t));
  $('preview').srcObject = stream;
  $('preview-empty').hidden = true;
  $('format').textContent = type;
  rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2500000 });
  rec.ondataavailable = (e) => {
    if (e.data.size) queue.push(e.data);
    pump();
  };
  rec.onstop = () => {
    ending = true;
    pump();
  };
  queue = [];
  seq = 0;
  sent = 0;
  began = Date.now();
  rec.start(1000);
  stream.getVideoTracks()[0].addEventListener('ended', stop);
  timer = setInterval(tick, 1000);
  onAir(true);
  say('Connecting...');
}

function stop() {
  if (!rec) return;
  if (rec.state !== 'inactive') rec.stop();
  for (const t of stream.getTracks()) t.stop();
  rec = null;
  clearInterval(timer);
  onAir(false);
  $('preview').srcObject = null;
  $('preview-empty').hidden = false;
  say('Stopped. The recording shows up in the library about a minute later.', 'ok');
}

function drawLarix() {
  const value = key.value.trim();
  if (!value) $('larix-qr').textContent = 'Type a key to see the code';
  else drawQR($('larix-qr'), larixLink(new URL(ORIGIN).hostname, value));
}

key.value = new URLSearchParams(location.search).get('k') || '';
key.addEventListener('input', drawLarix);
addEventListener('load', drawLarix);
$('show-key').addEventListener('click', () => {
  const show = key.type === 'password';
  key.type = show ? 'text' : 'password';
  setIcon($('show-key'), show ? 'eye-off' : 'eye');
  $('show-key').setAttribute('aria-pressed', String(show));
  $('show-key').setAttribute('aria-label', show ? 'Hide key' : 'Show key');
});
$('form').addEventListener('submit', goLive);
$('stop').addEventListener('click', stop);
if (!window.isSecureContext) {
  $('preview-text').textContent = NEED_HTTPS;
}
