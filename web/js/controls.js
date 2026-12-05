import { $, clock, setIcon } from './ui.js';

export function setupControls(video, live) {
  const root = $('player');
  const menu = $('quality-menu');
  let hideTimer = 0;
  let dragging = false;

  const end = () => (video.buffered.length ? video.buffered.end(video.buffered.length - 1) : 0);
  const toggle = () => (video.paused ? video.play().catch(() => {}) : video.pause());
  const mute = () => {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 1;
  };
  const full = () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (root.requestFullscreen) return root.requestFullscreen().catch(() => {});
    return video.webkitEnterFullscreen?.();
  };
  const closeMenu = () => {
    menu.hidden = true;
    $('quality-btn').setAttribute('aria-expanded', 'false');
  };

  function wake() {
    root.classList.remove('idle');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => !video.paused && menu.hidden && root.classList.add('idle'), 2800);
  }

  function paint() {
    setIcon($('play'), video.paused ? 'play' : 'pause');
    $('play').setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
    $('big-play').hidden = !video.paused || !$('notice').hidden || video.readyState < 2;
    const off = video.muted || video.volume === 0;
    setIcon($('mute'), off ? 'volume-x' : 'volume-2');
    $('mute').setAttribute('aria-label', off ? 'Unmute' : 'Mute');
    $('volume').value = off ? 0 : video.volume;
    $('unmute').hidden = !video.muted;
  }

  function tick() {
    if (live) {
      $('edge').classList.toggle('at-edge', end() - video.currentTime < 10);
      return;
    }
    $('time').textContent = `${clock(video.currentTime)} / ${clock(video.duration)}`;
    if (!dragging && video.duration) $('seek').value = Math.round((video.currentTime / video.duration) * 1000);
  }

  $('play').addEventListener('click', toggle);
  $('big-play').addEventListener('click', toggle);
  $('unmute').addEventListener('click', mute);
  $('mute').addEventListener('click', mute);
  $('full').addEventListener('click', full);
  video.addEventListener('click', (event) => event.pointerType !== 'touch' && toggle());
  video.addEventListener('dblclick', full);
  $('volume').addEventListener('input', () => {
    video.volume = Number($('volume').value);
    video.muted = video.volume === 0;
  });
  $('pip').hidden = !document.pictureInPictureEnabled;
  $('pip').addEventListener('click', () => {
    const inPip = document.pictureInPictureElement;
    const action = inPip ? document.exitPictureInPicture() : video.requestPictureInPicture();
    action.catch(() => {});
  });
  $('edge').addEventListener('click', () => {
    video.currentTime = Math.max(0, end() - 4);
    video.play().catch(() => {});
  });
  $('seek').addEventListener('input', () => {
    dragging = true;
    $('time').textContent = `${clock((($('seek').value) / 1000) * video.duration)} / ${clock(video.duration)}`;
  });
  $('seek').addEventListener('change', () => {
    dragging = false;
    video.currentTime = ($('seek').value / 1000) * video.duration;
  });
  $('quality-btn').addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    $('quality-btn').setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.addEventListener('click', (event) => !event.target.closest('.menu-wrap') && closeMenu());
  document.addEventListener('fullscreenchange', () => {
    setIcon($('full'), document.fullscreenElement ? 'minimize' : 'maximize');
    $('full').setAttribute('aria-label', document.fullscreenElement ? 'Exit full screen' : 'Full screen');
  });
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (key === ' ' && event.target.closest('button, a, summary')) return;
    if (key === ' ' || key === 'k') toggle();
    else if (key === 'f') full();
    else if (key === 'm') mute();
    else if (key === 'escape') closeMenu();
    else if (!live && key === 'arrowright') video.currentTime += 5;
    else if (!live && key === 'arrowleft') video.currentTime -= 5;
    else return;
    event.preventDefault();
    wake();
  });
  for (const type of ['pointermove', 'pointerdown', 'focusin']) root.addEventListener(type, wake);
  for (const type of ['play', 'pause', 'volumechange', 'loadeddata']) video.addEventListener(type, paint);
  video.addEventListener('waiting', () => ($('spinner').hidden = false));
  video.addEventListener('playing', () => ($('spinner').hidden = true));
  video.addEventListener('pause', () => ($('spinner').hidden = true));
  video.addEventListener('timeupdate', tick);
  setInterval(tick, 1000);

  $('seek').hidden = live;
  $('time').hidden = live;
  $('edge').hidden = !live;
  paint();
  wake();

  return {
    loading(on) {
      $('spinner').hidden = !on;
    },
    notice(text) {
      $('notice').hidden = !text;
      $('notice-text').textContent = text || '';
      if (text) $('spinner').hidden = true;
      paint();
    },
  };
}
