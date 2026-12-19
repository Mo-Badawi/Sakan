// Owner: incoming requests and stays.
import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, empty, errorState, bookingBadge, avatar } from '../../ui/common.js';
import { forOwner, respond } from '../../services/bookings.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { confirmDialog, promptDialog } from '../../ui/modal.js';
import { toastError, toastSuccess } from '../../ui/toast.js';
import { refresh } from '../../lib/router.js';
import { fmtRange, nightsLabel, money, timeLeft, timeAgo } from '../../lib/format.js';

const TABS = {
  requests: { label: 'طلبات جديدة', match: (b) => b.status === 'requested' },
  upcoming: { label: 'مؤكَّدة', match: (b) => b.status === 'accepted' },
  past: { label: 'مكتملة', match: (b) => b.status === 'completed' },
  closed: { label: 'أخرى', match: (b) => ['declined', 'cancelled', 'expired'].includes(b.status) },
};

export function requestCard(b) {
  return html`
    <div class="list-item" data-booking="${b.id}">
      <div class="list-item-head">
        ${avatar(b.party?.display_name)}
        <div class="main">
          <div class="row-between"><h3>${b.party?.display_name ?? 'طالب'} · ${b.listing?.title}</h3>${bookingBadge(b.status)}</div>
          <div class="muted">${fmtRange(b.check_in, b.check_out)} · ${nightsLabel(b.nights)} · ${b.guests} ${b.guests > 1 ? 'أشخاص' : 'شخص'} · <strong>${money(b.total)}</strong></div>
          ${b.message ? html`<p class="mt-1 mb-0">“${b.message}”</p>` : ''}
          <div class="tiny mt-1">${b.status === 'requested' ? html`${icon('clock', 'icon-sm')} ${timeLeft(b.expires_at)} للرد · ` : ''}وصل ${timeAgo(b.created_at)}</div>
        </div>
      </div>
      <div class="actions">
        ${b.status === 'requested' ? html`
          <button class="btn btn-primary btn-sm" data-respond="accept" data-id="${b.id}">${icon('check', 'icon-sm')} قبول</button>
          <button class="btn btn-danger btn-sm" data-respond="decline" data-id="${b.id}">${icon('x', 'icon-sm')} رفض</button>` : ''}
        <a class="btn btn-ghost btn-sm" href="#/bookings/${b.id}">التفاصيل والتواصل</a>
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
        if (!(await confirmDialog({ title: 'قبول طلب الحجز؟', body: 'سيظهر رقمك للطالب، وستُرفض تلقائياً أي طلبات أخرى لنفس الليالي.', confirm: 'قبول' }))) return;
        await respond(id, true);
        toastSuccess('تم قبول الحجز. تواصل مع الطالب لترتيب الوصول.');
      } else {
        const reason = await promptDialog({ title: 'رفض الطلب', label: 'السبب (يظهر للطالب، اختياري)', confirm: 'رفض', danger: true,
          placeholder: 'مثلاً: السكن غير متاح في هذه الفترة.' });
        if (reason == null) return;
        await respond(id, false, reason);
        toastSuccess('تم رفض الطلب');
      }
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });
}

export default async function ownerBookings({ el, query }) {
  const tab = query.tab in TABS ? query.tab : 'requests';
  render(el, html`<div class="page-head"><h1>الحجوزات</h1></div><div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let rows;
  try { rows = await forOwner(session.user.id); } catch (err) { return render(body, errorState(errorMessage(err))); }
  const list = rows.filter(TABS[tab].match);
  if (tab === 'upcoming') list.sort((a, b) => a.check_in.localeCompare(b.check_in));
  render(body, html`
    <div class="tabs" role="tablist">
      ${Object.entries(TABS).map(([k, t]) => html`<a class="tab" role="tab" href="#/owner/bookings?tab=${k}" aria-selected="${k === tab}">${t.label}<span class="count">${rows.filter(t.match).length}</span></a>`)}
    </div>
    ${list.length ? html`<div class="list">${list.map(requestCard)}</div>`
      : empty({ title: tab === 'requests' ? 'لا توجد طلبات جديدة' : 'لا يوجد شيء هنا', iconName: 'calendar',
          body: tab === 'requests' ? 'ستصلك الطلبات هنا وفي الإشعارات. ردّ بسرعة لتحصل على حجوزات أكثر.' : '' })}`);
  bindRequestActions(body);
}
