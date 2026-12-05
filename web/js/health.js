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
  const banner = document.createElement('p');
  banner.className = 'banner';
  banner.setAttribute('role', 'status');
  banner.textContent = `The server is resting to save cost. Hours: ${SERVER_HOURS}. Checking again every 30 s.`;
  document.querySelector('main').prepend(banner);
  const retry = async () => ((await serverUp()) ? location.reload() : setTimeout(retry, 30000));
  setTimeout(retry, 30000);
}
