import { ORIGIN } from '../config.js';
import { $, el } from './ui.js';

function savedName() {
  try {
    return localStorage.getItem('sh-name') || '';
  } catch {
    return '';
  }
}

function add(message) {
  const list = $('messages');
  const li = el('li');
  const at = new Date(message.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const time = el('time', '', at);
  li.append(el('strong', '', message.name), el('span', '', message.text), time);
  list.append(li);
  while (list.children.length > 100) list.firstElementChild.remove();
  list.scrollTop = list.scrollHeight;
}

export function startChat(channel, { onViewers, onState }) {
  $('chat').hidden = false;
  const name = $('chat-name');
  name.value = savedName() || `Guest ${Math.floor(1000 + Math.random() * 9000)}`;
  name.addEventListener('change', () => {
    try {
      localStorage.setItem('sh-name', name.value.trim());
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
  events.addEventListener('chat', (event) => add(JSON.parse(event.data)));

  $('chat-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = $('chat-text').value.trim();
    if (!text) return;
    const response = await fetch(`${ORIGIN}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ c: channel, name: name.value, text }),
    }).catch(() => null);
    if (response?.ok) {
      $('chat-text').value = '';
      $('chat-state').textContent = '';
    } else {
      $('chat-state').textContent = response?.status === 429 ? 'One message per second' : 'Not sent, try again';
    }
  });
}
