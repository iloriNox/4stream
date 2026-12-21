const W = 1280;
const H = 720;

function feed(stream) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  video.play().catch(() => {});
  return video;
}

function fit(video, w, h, cover) {
  const vw = video.videoWidth || 16;
  const vh = video.videoHeight || 9;
  const s = cover ? Math.max(w / vw, h / vh) : Math.min(w / vw, h / vh);
  return [vw * s, vh * s];
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function createMix(audio) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const ac = new AudioContext();
  const out = ac.createMediaStreamDestination();
  const parts = { screen: null, camera: null };
  const sounds = { screen: null, mic: null };

  function hear(name, stream) {
    sounds[name]?.disconnect();
    sounds[name] = null;
    if (stream?.getAudioTracks().length) {
      sounds[name] = ac.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
      sounds[name].connect(out);
    }
  }

  function draw() {
    ctx.fillStyle = '#140D29';
    ctx.fillRect(0, 0, W, H);
    const screen = parts.screen?.video;
    const cam = parts.camera?.video;
    if (screen) {
      const [w, h] = fit(screen, W, H, false);
      ctx.drawImage(screen, (W - w) / 2, (H - h) / 2, w, h);
    }
    if (cam && !screen) {
      const [w, h] = fit(cam, W, H, true);
      ctx.drawImage(cam, (W - w) / 2, (H - h) / 2, w, h);
    }
    if (cam && screen) {
      const w = 336;
      const h = 189;
      const x = W - w - 28;
      const y = H - h - 28;
      const [cw, ch] = fit(cam, w, h, true);
      ctx.save();
      rounded(ctx, x, y, w, h, 14);
      ctx.clip();
      ctx.drawImage(cam, x + (w - cw) / 2, y + (h - ch) / 2, cw, ch);
      ctx.restore();
      rounded(ctx, x, y, w, h, 14);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#E8B84A';
      ctx.stroke();
    }
    if (!cam && !screen) {
      ctx.fillStyle = '#F3EAD7';
      ctx.font = '600 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Be right back', W / 2, H / 2);
    }
  }

  const beat = new Worker(new URL('./beat.js', import.meta.url));
  beat.onmessage = draw;
  draw();
  hear('mic', audio);

  function set(name, stream) {
    parts[name]?.stream.getTracks().forEach((t) => t.stop());
    parts[name] = stream ? { stream, video: feed(stream) } : null;
    if (name === 'screen') hear('screen', stream);
  }

  return {
    stream: new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...out.stream.getAudioTracks()]),
    set,
    get: (name) => parts[name]?.stream,
    stop() {
      beat.terminate();
      set('screen', null);
      set('camera', null);
      for (const t of audio?.getTracks() || []) t.stop();
      ac.close();
    },
  };
}
