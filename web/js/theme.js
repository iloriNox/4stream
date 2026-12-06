const lightMedia = matchMedia('(prefers-color-scheme: light)');

function savedTheme() {
  try {
    return localStorage.getItem('4s-theme');
  } catch {
    return null;
  }
}

function applyTheme() {
  document.documentElement.dataset.theme = savedTheme() || (lightMedia.matches ? 'light' : 'dark');
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem('4s-theme', next);
  } catch {}
  applyTheme();
}

applyTheme();
lightMedia.addEventListener('change', applyTheme);
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('theme')?.addEventListener('click', toggleTheme);
});
