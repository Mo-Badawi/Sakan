// Small shared view fragments.
import { html } from '../lib/html.js';
import { icon } from './icons.js';
import { BOOKING_STATUS, LISTING_STATUS, initials } from '../lib/format.js';
import { t, isEn } from '../lib/i18n.js';
import { nameL, fitsLang } from '../lib/l10n.js';

export const spinner = () => html`<div class="spinner" role="status" aria-label="${t('جارٍ التحميل', 'Loading')}"></div>`;

export function empty({ title, body = '', iconName = 'inbox', action = '' }) {
  return html`<div class="empty">${icon(iconName)}<h3>${title}</h3>${body ? html`<p>${body}</p>` : ''}${action}</div>`;
}

/** A cheerful success panel with a little confetti burst (respects reduced motion). */
export function celebrate({ title, body = '' }) {
  const bits = Array.from({ length: 14 }, (_, i) => i);
  return html`<div class="celebrate" role="status">
    <div class="confetti" aria-hidden="true">${bits.map((i) => html`<i style="--i:${i}"></i>`)}</div>
    <div class="celebrate-icon">${icon('check')}</div>
    <h2>${title}</h2>${body ? html`<p>${body}</p>` : ''}
  </div>`;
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
  if (!count) return html`<span class="badge badge-accent">${t('جديد', 'New')}</span>`;
  return html`<span class="rating" aria-label="${t(`التقييم ${avg} من 5`, `Rated ${avg} out of 5`)}">${icon('star', 'icon-fill')}${Number(avg).toFixed(1)} <span class="tiny">(${count})</span></span>`;
}

export const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export const avatar = (name, cls = '') => html`<span class="avatar ${cls}" aria-hidden="true">${initials(nameL(name))}</span>`;

/** Text someone typed (review, message, reason). When it is in the other language it stays
 *  hidden behind a "Show original" button, so each UI language shows only its own script.
 *  The button is handled globally in main.js. */
export function userText(text, cls = '') {
  if (!text) return '';
  if (fitsLang(text)) return html`<span class="${cls}">${text}</span>`;
  return html`<span class="orig ${cls}"><button type="button" class="orig-btn" data-show-original>${icon('globe', 'icon-sm')} ${t('مكتوب بالإنجليزية · اعرض النص', 'Written in Arabic · Show text')}</button><span class="orig-text" hidden lang="${isEn ? 'ar' : 'en'}" dir="${isEn ? 'rtl' : 'ltr'}">${text}</span></span>`;
}

/** Small "Sample" badge for demo listings. */
export const demoBadge = () => html`<span class="badge badge-demo">${icon('sparkle', 'icon-sm')} ${t('إعلان تجريبي', 'Sample listing')}</span>`;

export function photo(url, alt = '') {
  return url
    ? html`<img src="${url}" alt="${alt}" loading="lazy" decoding="async">`
    : html`<div class="placeholder-photo">${icon('building')}</div>`;
}

export const verifiedBadge = () => html`<span class="badge badge-primary">${icon('shield', 'icon-sm')} ${t('مالك موثّق', 'Verified owner')}</span>`;

export function backLink(href, label) {
  return html`<a class="back-link" href="${href}">${icon('chevronRight', 'icon-sm')} ${label}</a>`;
}
