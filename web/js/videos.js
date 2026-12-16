import { $, ago, button, el, icon, say, toast } from './ui.js';

const STATUS = { uploading: 'Uploading', converting: 'Converting', processing: 'Processing', ready: 'Ready',
  failed: 'Failed, try another file' };
export const size = (n) => (n >= 1e9 ? `${n / 1e9} GB` : `${Math.round(n / 1e6)} MB`);

export function videoRow(v, api, refresh) {
  const li = el('li');
  const text = el('div', 'grow');
  const state = v.status === 'uploading' ? `Uploading ${v.progress}%` : STATUS[v.status] || v.status;
  text.append(el('strong', '', v.title), el('span', 'muted', ` · ${state} · ${ago(v.createdAt)}`));
  const actions = el('div', 'actions');
  if (v.status === 'ready') {
    const watch = el('a', 'btn btn-ghost');
    watch.href = `watch.html?v=vod-${encodeURIComponent(v.id)}`;
    watch.append(icon('circle-play'), 'Watch');
    actions.append(watch);
  }
  if (v.status !== 'uploading') {
    actions.append(button('Rename', 'settings-2', async () => {
      const title = prompt('New name for this video', v.title);
      if (!title) return;
      try {
        await api('videos/rename', { method: 'POST', body: { id: v.id, title } });
        toast('Renamed');
        refresh();
      } catch (err) {
        toast(err.message);
      }
    }), button('Delete', 'trash-2', async () => {
      if (!confirm(`Delete "${v.title}"? This cannot be undone.`)) return;
      try {
        await api('videos/delete', { method: 'POST', body: { id: v.id } });
        toast('Deleted');
        refresh();
      } catch (err) {
        toast(err.message);
      }
    }, 'btn-danger'));
  }
  li.append(text, actions);
  return li;
}

export function sendFile(url, headers, limit, done) {
  const file = $('upload-file').files[0];
  if (!file) return;
  if (file.size > limit) return say('upload-msg', `This file is over ${size(limit)}. Pick a shorter or smaller video.`,
    'error');
  const xhr = new XMLHttpRequest();
  const bar = $('upload-bar');
  xhr.open('POST', `${url}?name=${encodeURIComponent(file.name)}`);
  for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
  xhr.upload.onprogress = (e) => {
    bar.firstElementChild.style.width = `${Math.round((100 * e.loaded) / e.total)}%`;
    say('upload-msg', `Uploading ${Math.round((100 * e.loaded) / e.total)}%. Keep this tab open.`);
  };
  xhr.onload = () => {
    $('upload-send').disabled = false;
    bar.hidden = true;
    let data = {};
    try {
      data = JSON.parse(xhr.responseText || '{}');
    } catch {}
    if (xhr.status === 200) {
      say('upload-msg', 'Uploaded. It is converting now and plays in a few minutes.', 'ok');
      $('upload-file').value = '';
    } else {
      say('upload-msg', data.error || `Upload failed (${xhr.status}). Try again.`, 'error');
    }
    done();
  };
  xhr.onerror = () => {
    $('upload-send').disabled = false;
    bar.hidden = true;
    say('upload-msg', 'The connection broke during the upload. Check your internet and try again.', 'error');
  };
  $('upload-send').disabled = true;
  bar.hidden = false;
  bar.firstElementChild.style.width = '0%';
  xhr.send(file);
}
