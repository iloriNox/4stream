import { ORIGIN } from '../config.js';
import { $, el } from './ui.js';

function saved(name, make) {
  try {
    let value = localStorage.getItem(name);
    if (!value && make) {
      value = make();
      localStorage.setItem(name, value);
    }
    return value || '';
  } catch {
    return make ? make() : '';
  }
}

const clientId = () => saved('4s-id', () => crypto.getRandomValues(new Uint32Array(3)).join('').slice(0, 24));

function add(message) {
  const list = $('messages');
  const li = el('li');
  li.dataset.id = message.id;
  const at = new Date(message.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const name = el('strong', message.owner ? 'owner' : '', message.name);
  if (message.owner) name.title = 'Channel owner';
  li.append(name, el('span', '', message.text), el('time', '', at));
  list.append(li);
  while (list.children.length > 100) list.firstElementChild.remove();
  list.scrollTop = list.scrollHeight;
}

export function startChat(channel, { onViewers, onState, onRec }) {
  $('chat').hidden = false;
  const name = $('chat-name');
  name.value = saved('4s-name') || `Guest ${Math.floor(1000 + Math.random() * 9000)}`;
  name.addEventListener('change', () => {
    try {
      localStorage.setItem('4s-name', name.value.trim());
    } catch {}
  });

  const events = new EventSource(`${ORIGIN}/api/events?c=${encodeURIComponent(channel)}`);
  events.addEventListener('open', () => {
    $('chat-state').textContent = '';
    for (const li of [...$('messages').children]) if (!li.classList.contains('hint')) li.remove();
  });
  events.addEventListener('error', () => ($('chat-state').textContent = 'Reconnecting...'));
  events.addEventListener('viewers', (event) => onViewers(JSON.parse(event.data).n));
  events.addEventListener('state', (event) => onState(JSON.parse(event.data).live));
  events.addEventListener('rec', (event) => onRec(JSON.parse(event.data).on));
  events.addEventListener('chat', (event) => add(JSON.parse(event.data)));
  events.addEventListener('delete', (event) => {
    document.querySelector(`#messages li[data-id="${JSON.parse(event.data).id}"]`)?.remove();
  });

  $('chat-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = $('chat-text').value.trim();
    if (!text) return;
    const response = await fetch(`${ORIGIN}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ c: channel, name: name.value, text, id: clientId() }),
    }).catch(() => null);
    if (response?.ok) {
      $('chat-text').value = '';
      $('chat-state').textContent = '';
      return;
    }
    const data = await response?.json().catch(() => ({}));
    $('chat-state').textContent = data?.error || 'Not sent. Check your internet and try again.';
  });
}
