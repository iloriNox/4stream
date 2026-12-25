import { ORIGIN } from '../config.js';
import { $, clock } from './ui.js';
import { createMix } from './mix.js';

const types = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
const NEED_HTTPS = 'Camera and screen need the secure site. Open the https:// address of 4Stream.';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CAM = { width: 1280, height: 720, frameRate: 30, facingMode: 'user' };
const shareScreen = () => navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });

export const onPhone = matchMedia('(pointer: coarse)').matches && !navigator.mediaDevices?.getDisplayMedia;

export function setupCamera(getKey) {
  let stream = null;
  let mix = null;
  let rec = null;
  let queue = [];
  let seq = 0;
  let sent = 0;
  let began = 0;
  let timer = 0;
  let sending = false;
  let ending = false;
  let awake = null;

  const source = () => document.querySelector('input[name="source"]:checked').value;
  const send = (url, body) => fetch(url, { method: 'POST', body, headers: { 'X-Stream-Key': getKey() } });
  const say = (text, kind = '') => {
    $('cam-msg').textContent = text;
    $('cam-msg').dataset.kind = kind;
  };

  function onAir(on) {
    $('go').hidden = on;
    $('stop').hidden = !on;
    $('on-air').hidden = !on;
    for (const input of document.querySelectorAll('input[name="source"]')) input.disabled = on;
  }

  async function stayAwake() {
    if (rec && !document.hidden) awake = await navigator.wakeLock?.request('screen').catch(() => null);
  }

  function tick() {
    $('s-time').textContent = clock((Date.now() - began) / 1000);
    $('s-chunks').textContent = seq;
    $('s-bytes').textContent = `${(sent / 1e6).toFixed(1)} MB`;
  }

  function capture(kind) {
    if (kind === 'screen') return shareScreen();
    if (kind === 'mix') return startMix();
    return navigator.mediaDevices.getUserMedia({ video: { ...CAM, facingMode: kind }, audio: true });
  }

  function toggles() {
    $('cam-toggle').hidden = !mix;
    $('screen-toggle').hidden = !mix;
    if (!mix) return;
    $('cam-toggle').textContent = mix.get('camera') ? 'Turn camera off' : 'Turn camera on';
    $('screen-toggle').textContent = mix.get('screen') ? 'Stop sharing screen' : 'Share screen';
  }

  function watchScreen(screen) {
    screen.getVideoTracks()[0].addEventListener('ended', () => {
      if (mix?.get('screen') !== screen) return;
      mix.set('screen', null);
      toggles();
    });
  }

  async function startMix() {
    const screen = await shareScreen();
    const media = await navigator.mediaDevices.getUserMedia({ video: CAM, audio: true }).catch(() => null);
    mix = createMix(media && new MediaStream(media.getAudioTracks()));
    mix.set('screen', screen);
    if (media) mix.set('camera', new MediaStream(media.getVideoTracks()));
    watchScreen(screen);
    return mix.stream;
  }

  async function flip(name) {
    if (!mix) return;
    if (mix.get(name)) {
      mix.set(name, null);
      return toggles();
    }
    try {
      const got = name === 'screen' ? await shareScreen() : await navigator.mediaDevices.getUserMedia({ video: CAM });
      if (!mix) return got.getTracks().forEach((t) => t.stop());
      mix.set(name, got);
      if (name === 'screen') watchScreen(got);
    } catch {
      say(`Could not open the ${name}. You are still live.`, 'error');
    }
    toggles();
  }

  function halt(text) {
    queue = [];
    stop();
    say(text, 'error');
  }

  async function pump() {
    if (sending) return;
    if (!queue.length) {
      if (ending) send(`${ORIGIN}/api/ingest/stop`).catch(() => {});
      ending = false;
      return;
    }
    sending = true;
    try {
      const { videoWidth, videoHeight } = $('preview');
      const size = seq ? '' : `&size=${videoWidth}x${videoHeight}`;
      const response = await send(`${ORIGIN}/api/ingest?seq=${seq}${size}`, queue[0]);
      if (response.status === 403) halt('The channel key was not accepted. Close Studio and open it again.');
      else if (response.status === 409) halt('This channel is already live from OBS or a phone. Stop that first.');
      else if (!response.ok) throw new Error(`server answered ${response.status}`);
      else {
        if (seq === 0) say('You are live. Viewers see you in 5 to 10 seconds.', 'ok');
        sent += queue.shift().size;
        seq++;
        $('s-net').textContent = 'Good';
      }
    } catch (err) {
      $('s-net').textContent = 'Retrying';
      say(`Network problem (${err.message}). Retrying, keep this tab open.`, 'error');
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
      const what = ['user', 'environment'].includes(source()) ? 'camera' : 'screen';
      const fix = err.name === 'NotAllowedError' ? `Press Allow when the browser asks for the ${what}.`
        : `Close other apps that use the ${what}, then try again.`;
      return say(`Could not open the ${what}. ${fix}`, 'error');
    }
    const type = types.find((t) => MediaRecorder.isTypeSupported(t));
    $('preview').srcObject = stream;
    $('preview-empty').hidden = true;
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
    stayAwake();
    toggles();
    say('Connecting...');
  }

  function stop() {
    if (!rec) return;
    if (rec.state !== 'inactive') rec.stop();
    for (const t of stream.getTracks()) t.stop();
    mix?.stop();
    mix = null;
    toggles();
    rec = null;
    awake?.release();
    awake = null;
    clearInterval(timer);
    onAir(false);
    $('preview').srcObject = null;
    $('preview-empty').hidden = false;
    say('Stopped. If recording was on, the video shows up in Videos about a minute later.', 'ok');
  }

  if (onPhone) {
    for (const value of ['screen', 'mix']) $('cam-form').querySelector(`[value="${value}"]`).parentElement.hidden = true;
    $('cam-form').querySelector('[value="environment"]').checked = true;
    $('preview-text').textContent = 'Your camera shows here when you go live.';
  }
  document.addEventListener('visibilitychange', stayAwake);
  $('cam-form').addEventListener('submit', goLive);
  $('stop').addEventListener('click', stop);
  $('cam-toggle').addEventListener('click', () => flip('camera'));
  $('screen-toggle').addEventListener('click', () => flip('screen'));
  if (!window.isSecureContext) $('preview-text').textContent = NEED_HTTPS;
  return { stop };
}
