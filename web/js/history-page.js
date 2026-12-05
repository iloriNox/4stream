import { clearHistory, loadHistory, removeItem } from './history.js';
import { $, ago, card, clock, el, icon, reveal, thumbOf, toast } from './ui.js';

function row(h) {
  const li = el('li');
  const done = h.pos >= h.dur - 10;
  const link = card({
    href: `watch.html?v=${encodeURIComponent(h.id)}`,
    title: h.title,
    meta: `${done ? 'Watched' : `Stopped at ${clock(h.pos)} of ${clock(h.dur)}`} · ${ago(h.at)}`,
    image: thumbOf(h.id),
    badge: clock(h.dur),
  });
  const track = el('div', 'bar-track');
  track.append(el('i'));
  track.firstChild.style.width = `${Math.min(100, Math.round((h.pos / h.dur) * 100))}%`;
  link.querySelector('.card-body').append(track);
  const remove = el('button', 'icon-btn');
  remove.type = 'button';
  remove.setAttribute('aria-label', `Remove ${h.title} from history`);
  remove.append(icon('x'));
  remove.addEventListener('click', () => {
    removeItem(h.id);
    render();
  });
  li.append(link, remove);
  return li;
}

function render() {
  const list = loadHistory();
  $('list').replaceChildren(...list.map(row));
  reveal($('list').children);
  $('empty').hidden = list.length > 0;
  $('clear').hidden = list.length === 0;
}

$('clear').addEventListener('click', () => $('confirm').showModal());
$('confirm').addEventListener('close', () => {
  if ($('confirm').returnValue !== 'yes') return;
  clearHistory();
  render();
  toast('History cleared');
});

render();
