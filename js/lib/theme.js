// Colour theme: 'light', 'dark' or 'system' (follows the device, the default).
// index.html applies the saved theme before first paint to avoid a flash.

const KEY = 'sakan.theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');

export function getTheme() {
  try { return localStorage.getItem(KEY) || 'system'; } catch { return 'system'; }
}

function apply(choice) {
  const dark = choice === 'dark' || (choice === 'system' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B1220' : '#0F766E');
}

export function setTheme(choice) {
  try { localStorage.setItem(KEY, choice); } catch { /* ignore */ }
  apply(choice);
}

apply(getTheme());
media.addEventListener('change', () => { if (getTheme() === 'system') apply('system'); });
