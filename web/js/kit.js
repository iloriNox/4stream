import { drawChart } from './chart.js';
import { drawQR } from './share.js';
import { toast } from './ui.js';

const $ = (id) => document.getElementById(id);
for (const node of document.querySelectorAll('[data-w]')) node.style.width = node.dataset.w;
for (const node of document.querySelectorAll('[data-v]')) node.style.setProperty('--v', node.dataset.v);
drawQR($('k-qr'), 'https://4stream.example/watch?c=test');
drawQR($('qr'), 'https://4stream.example/watch?c=test');

const points = Array.from({ length: 90 }, (_, i) => ({
  estimate: (3 + 4 * Math.abs(Math.sin(i / 11)) + (i % 7) * 0.2) * 1e6,
  bitrate: (i < 30 ? 1.2 : i < 55 ? 2.8 : 5) * 1e6,
  buffer: 6 + 5 * Math.abs(Math.sin(i / 17)),
}));
const paint = () => drawChart($('chart'), points, 60);
document.fonts.ready.then(paint);
addEventListener('resize', paint);

const open = {
  share: () => $('share-dialog').showModal(),
  confirm: () => $('confirm').showModal(),
  menu: () => $('quality-menu').show(),
  sheet: () => {
    $('quality-menu').classList.add('sheet');
    $('quality-menu').showModal();
  },
  toast: () => toast('Link copied'),
};
open[location.hash.slice(6)]?.();
