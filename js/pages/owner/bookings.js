// Owner: incoming requests and stays.
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, bookingBadge, avatar, userText } from '../../ui/common.js';
import { forOwner, respond } from '../../services/bookings.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { confirmDialog, promptDialog } from '../../ui/modal.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { refresh } from '../../lib/router.js';
import { fmtRange, nightsLabel, money, timeLeft, timeAgo } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../../lib/l10n.js';

const TABS = {
  requests: { label: t('طلبات جديدة', 'New requests'), match: (b) => b.status === 'requested' },
  upcoming: { label: t('مؤكَّدة', 'Confirmed'), match: (b) => b.status === 'accepted' },
  past: { label: t('مكتملة', 'Completed'), match: (b) => b.status === 'completed' },
  closed: { label: t('أخرى', 'Other'), match: (b) => ['declined', 'cancelled', 'expired'].includes(b.status) },
};

export function requestCard(b) {
  return html`
    <div class="list-item" data-booking="${b.id}">
      <div class="list-item-head">
        ${avatar(b.party?.display_name)}
        <div class="main">
          <div class="row-between"><h3>${nameL(b.party?.display_name) || t('طالب', 'Student')} · ${listingTitle(b.listing)}</h3>${bookingBadge(b.status)}</div>
          <div class="muted">${fmtRange(b.check_in, b.check_out)} · ${nightsLabel(b.nights)} · ${b.guests} ${b.guests > 1 ? t('أشخاص', 'guests') : t('شخص', 'guest')} · <strong>${money(b.total)}</strong></div>
          ${b.message ? html`<p class="mt-1 mb-0">${userText(b.message)}</p>` : ''}
          <div class="tiny mt-1">${b.status === 'requested' ? html`${icon('clock', 'icon-sm')} ${timeLeft(b.expires_at)} ${t('للرد · ', 'to reply · ')}` : ''}${t('وصل ', 'received ')}${timeAgo(b.created_at)}</div>
        </div>
      </div>
      <div class="actions">
        ${b.status === 'requested' ? html`
          <button class="btn btn-primary btn-sm" data-respond="accept" data-id="${b.id}">${icon('check', 'icon-sm')} ${t('قبول', 'Accept')}</button>
          <button class="btn btn-danger btn-sm" data-respond="decline" data-id="${b.id}">${icon('x', 'icon-sm')} ${t('رفض', 'Decline')}</button>` : ''}
        <a class="btn btn-ghost btn-sm" href="#/bookings/${b.id}">${t('التفاصيل والتواصل', 'Details & contact')}</a>
      </div>
    </div>`;
}

export function bindRequestActions(root) {
  root.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-respond]');
    if (!a) return;
    const id = a.dataset.id;
    try {
      if (a.dataset.respond === 'accept') {
        if (!(await confirmDialog({ title: t('قبول طلب الحجز؟', 'Accept this request?'), body: t('سيظهر رقمك للطالب، وستُرفض تلقائياً أي طلبات أخرى لنفس الليالي.', 'The student will see your number, and other requests for the same nights will be declined automatically.'), confirm: t('قبول', 'Accept') }))) return;
        await respond(id, true);
        toastSuccess(t('تم قبول الحجز. تواصل مع الطالب لترتيب الوصول.', 'Booking accepted. Contact the student to arrange arrival.'));
      } else {
        const reason = await promptDialog({ title: t('رفض الطلب', 'Decline request'), label: t('السبب (يظهر للطالب، اختياري)', 'Reason (shown to the student, optional)'), confirm: t('رفض', 'Decline'), danger: true,
          placeholder: t('مثلاً: السكن غير متاح في هذه الفترة.', 'e.g. The place is not available in this period.') });
        if (reason == null) return;
        await respond(id, false, reason);
        toastSuccess(t('تم رفض الطلب', 'Request declined'));
      }
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });
}

export default async function ownerBookings({ el, query }) {
  const tab = query.tab in TABS ? query.tab : 'requests';
  render(el, html`<div class="page-head"><h1>${t('الحجوزات', 'Bookings')}</h1></div><div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await forOwner(session.user.id); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const list = rows.filter(TABS[tab].match);
  if (tab === 'upcoming') list.sort((a, b) => a.check_in.localeCompare(b.check_in));
  render(body, html`
    <div class="tabs" role="tablist">
      ${Object.entries(TABS).map(([k, tb]) => html`<a class="tab" role="tab" href="#/owner/bookings?tab=${k}" aria-selected="${k === tab}">${tb.label}<span class="count">${rows.filter(tb.match).length}</span></a>`)}
    </div>
    ${list.length ? html`<div class="list">${list.map(requestCard)}</div>`
      : empty({ title: tab === 'requests' ? t('لا توجد طلبات جديدة', 'No new requests') : t('لا يوجد شيء هنا', 'Nothing here yet'), iconName: 'calendar',
          body: tab === 'requests' ? t('ستصلك الطلبات هنا وفي الإشعارات. ردّ بسرعة لتحصل على حجوزات أكثر.', 'Requests arrive here and in your notifications. Reply quickly to get more bookings.') : '' })}`);
  bindRequestActions(body);
}
