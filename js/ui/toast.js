import { html, render } from '../lib/html.js';

export function toast(message, type = 'info', ms = 3500) {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  render(el, html`${message}`);
  host.append(el);
  setTimeout(() => el.remove(), ms);
}
export const toastError = (m) => toast(m, 'error', 5000);
export const toastSuccess = (m) => toast(m, 'success');
