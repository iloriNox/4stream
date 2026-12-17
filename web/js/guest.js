import { ORIGIN } from '../config.js';

function guestId() {
  try {
    const saved = localStorage.getItem('4s-guest');
    if (saved) return saved;
  } catch {}
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem('4s-guest', id);
  } catch {}
  return id;
}

export const guest = guestId();

export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${ORIGIN}/api/guest/${path}`, {
    method,
    cache: 'no-store',
    headers: { 'X-Guest-Id': guest, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error('The server is not reachable. Check your internet and try again.');
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The server answered ${response.status}. Try again.`);
  return data;
}
