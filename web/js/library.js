import { guard } from './health.js';
import { $, el, getJson, item, reveal, vodCard, vodTitle } from './ui.js';

const filters = [['All', ''], ['Live recordings', 'live'], ['Uploads', 'upload']];
let videos = [];
let busy = 0;
let source = '';

function render() {
  const words = $('search').value.trim().toLowerCase();
  const shown = videos.filter((v) => (!source || v.source === source) && vodTitle(v).toLowerCase().includes(words));
  $('videos').replaceChildren(...shown.map((v) => item(vodCard(v))));
  reveal($('videos').children);
  $('empty').hidden = shown.length > 0;
  $('count').textContent = `${shown.length} videos` + (busy ? ` · ${busy} still processing` : '');
}

for (const [text, value] of filters) {
  const chip = el('button', 'chip', text);
  chip.type = 'button';
  chip.setAttribute('aria-pressed', String(value === source));
  chip.addEventListener('click', () => {
    source = value;
    for (const c of $('filter').children) c.setAttribute('aria-pressed', String(c === chip));
    render();
  });
  $('filter').append(chip);
}
$('search').addEventListener('input', render);

guard(async () => {
  const all = await getJson('/api/vod');
  videos = all.filter((v) => v.status === 'ready');
  busy = all.filter((v) => v.status === 'processing' || v.status === 'converting').length;
  render();
});
