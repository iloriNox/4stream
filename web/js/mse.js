export const MSE = window.MediaSource || window.ManagedMediaSource;

export function attach(video, source) {
  if (!window.MediaSource && window.ManagedMediaSource) {
    video.disableRemotePlayback = true;
    if ('srcObject' in video) {
      video.srcObject = source;
      return;
    }
  }
  video.src = URL.createObjectURL(source);
}
