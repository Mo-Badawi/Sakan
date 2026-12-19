// Small shared view fragments.
import { html } from '../lib/html.js';
import { icon } from './icons.js';
import { BOOKING_STATUS, LISTING_STATUS, initials } from '../lib/format.js';

export const spinner = () => html`<div class="spinner" role="status" aria-label="جارٍ التحميل"></div>`;

export function empty({ title, body = '', iconName = 'inbox', action = '' }) {
  return html`<div class="empty">${icon(iconName)}<h3>${title}</h3>${body ? html`<p>${body}</p>` : ''}${action}</div>`;
}

export function errorState(message) {
  return html`<div class="alert alert-error" role="alert">${icon('alert')}<div>${message}</div></div>`;
}

export function bookingBadge(status) {
  const s = BOOKING_STATUS[status] ?? { label: status, cls: '' };
  return html`<span class="badge ${s.cls}">${s.label}</span>`;
}

export function listingBadge(status) {
  const s = LISTING_STATUS[status] ?? { label: status, cls: '' };
  return html`<span class="badge ${s.cls}">${s.label}</span>`;
}

export function rating(avg, count) {
  if (!count) return html`<span class="badge badge-accent">جديد</span>`;
  return html`<span class="rating" aria-label="التقييم ${avg} من 5">${icon('star', 'icon-fill')}${Number(avg).toFixed(1)} <span class="tiny">(${count})</span></span>`;
}

export const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export const avatar = (name, cls = '') => html`<span class="avatar ${cls}" aria-hidden="true">${initials(name)}</span>`;

export function photo(url, alt = '') {
  return url
    ? html`<img src="${url}" alt="${alt}" loading="lazy" decoding="async">`
    : html`<div class="placeholder-photo">${icon('building')}</div>`;
}

export const verifiedBadge = () => html`<span class="badge badge-olive">${icon('shield', 'icon-sm')} مالك موثّق</span>`;

export function backLink(href, label) {
  return html`<a class="back-link" href="${href}">${icon('chevronRight', 'icon-sm')} ${label}</a>`;
}
