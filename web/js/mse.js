export const MSE = window.MediaSource || window.ManagedMediaSource;

export function attach(video, source) {
  if (!window.MediaSource && window.ManagedMediaSource) {
    video.disableRemotePlayback = true;
    try {
      video.srcObject = source;
      return;
    } catch {}
  }
  video.src = URL.createObjectURL(source);
}
