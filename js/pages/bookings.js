// Student: my bookings.
import { html, render, $ } from '../lib/html.js';
import { spinner, empty, errorState, bookingBadge, photo } from '../ui/common.js';
import { forStudent } from '../services/bookings.js';
import { photoUrl } from '../services/listings.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { fmtRange, nightsLabel, money, timeLeft } from '../lib/format.js';

const TABS = {
  upcoming: { label: 'القادمة', match: (b) => b.status === 'requested' || b.status === 'accepted' },
  past: { label: 'السابقة', match: (b) => b.status === 'completed' },
  closed: { label: 'الملغاة والمرفوضة', match: (b) => ['declined', 'cancelled', 'expired'].includes(b.status) },
};

export function bookingRow(b, hrefBase = '#/bookings/') {
  return html`
    <a class="list-item booking-row" href="${hrefBase}${b.id}" data-booking="${b.id}">
      <div class="thumb">${photo(photoUrl(b.cover_path), '')}</div>
      <div>
        <div class="row-between"><h3>${b.listing?.title ?? 'سكن'}</h3>${bookingBadge(b.status)}</div>
        <div class="meta">${fmtRange(b.check_in, b.check_out)} · ${nightsLabel(b.nights)} · ${money(b.total)}</div>
        ${b.status === 'requested' ? html`<div class="tiny">${timeLeft(b.expires_at)} لردّ المالك</div>` : ''}
      </div>
    </a>`;
}

export default async function bookings({ el, query }) {
  const tab = query.tab in TABS ? query.tab : 'upcoming';
  render(el, html`<div class="page-head"><h1>حجوزاتي</h1></div><div id="body">${spinner()}</div>`);
  let rows;
  try { rows = await forStudent(session.user.id); } catch (err) { return render($('#body', el), errorState(errorMessage(err))); }

  const list = rows.filter(TABS[tab].match);
  if (tab === 'upcoming') list.sort((a, b) => a.check_in.localeCompare(b.check_in));
  render($('#body', el), html`
    <div class="tabs" role="tablist">
      ${Object.entries(TABS).map(([k, t]) => html`
        <a class="tab" role="tab" href="#/bookings?tab=${k}" aria-selected="${k === tab}">${t.label}<span class="count">${rows.filter(t.match).length}</span></a>`)}
    </div>
    ${list.length ? html`<div class="list">${list.map((b) => bookingRow(b))}</div>`
      : empty({ title: tab === 'upcoming' ? 'لا توجد حجوزات قادمة' : 'لا يوجد شيء هنا بعد', iconName: 'calendar',
          body: tab === 'upcoming' ? 'ابحث عن سكن قرب جامعتك وأرسل طلب حجز.' : '',
          action: tab === 'upcoming' ? html`<a class="btn btn-primary" href="#/">تصفّح السكنات</a>` : '' })}
  `);
}
