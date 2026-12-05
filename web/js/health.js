import { ORIGIN, SERVER_HOURS } from '../config.js';

export async function serverUp() {
  try {
    const response = await fetch(`${ORIGIN}/api/health`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

export async function guard(start) {
  if (await serverUp()) return start();
  const box = document.createElement('section');
  const moon = document.createElement('div');
  const title = document.createElement('h2');
  const text = document.createElement('p');
  box.className = 'resting';
  box.setAttribute('role', 'status');
  moon.className = 'moon';
  title.textContent = 'The server is resting';
  text.textContent = `It sleeps to save cost. Hours: ${SERVER_HOURS}. This page checks again every 30 s ` +
    'and opens by itself.';
  box.append(moon, title, text);
  document.querySelector('main').prepend(box);
  const retry = async () => ((await serverUp()) ? location.reload() : setTimeout(retry, 30000));
  setTimeout(retry, 30000);
}
