import { html, render, $ } from '../../lib/html.js';
import { spinner, empty, errorState, bookingBadge } from '../../ui/common.js';
import { all } from '../../services/bookings.js';
import { errorMessage } from '../../lib/errors.js';
import { BOOKING_STATUS, fmtRange, nightsLabel, money, fmtDateTime } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../../lib/l10n.js';

export default async function adminBookings({ el, query }) {
  const status = query.status in BOOKING_STATUS ? query.status : '';
  render(el, html`<div class="page-head"><h1>${t('الحجوزات', 'Bookings')}</h1></div><div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await all(status || null); } catch (err) { return render(body, errorState(errorMessage(err))); }
  render(body, html`
    <div class="tabs" role="tablist">
      <a class="tab" role="tab" href="#/admin/bookings" aria-selected="${!status}">${t('الكل', 'All')}</a>
      ${Object.entries(BOOKING_STATUS).map(([k, s]) => html`<a class="tab" role="tab" href="#/admin/bookings?status=${k}" aria-selected="${k === status}">${s.label}</a>`)}
    </div>
    ${rows.length ? html`
      <div class="table-wrap"><table class="table">
        <thead><tr><th>${t('السكن', 'Place')}</th><th>${t('الطالب', 'Student')}</th><th>${t('التواريخ', 'Dates')}</th><th>${t('المبلغ', 'Amount')}</th><th>${t('العمولة', 'Commission')}</th><th>${t('الحالة', 'Status')}</th><th>${t('أُنشئ', 'Created')}</th><th></th></tr></thead>
        <tbody>${rows.map((b) => html`
          <tr><td>${b.listing ? listingTitle(b.listing) : '—'}</td><td>${nameL(b.party?.display_name) || '—'}</td>
            <td>${fmtRange(b.check_in, b.check_out)} <span class="tiny">(${nightsLabel(b.nights)})</span></td>
            <td>${money(b.total)}</td><td>${money(b.commission_amount)}</td><td>${bookingBadge(b.status)}</td>
            <td class="tiny">${fmtDateTime(b.created_at)}</td><td><a href="#/bookings/${b.id}">${t('التفاصيل', 'Details')}</a></td></tr>`)}</tbody>
      </table></div>` : empty({ title: t('لا توجد حجوزات', 'No bookings'), iconName: 'calendar' })}`);
}
