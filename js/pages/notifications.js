// Notification centre. Text is rendered here from the trigger's type + data.
import { html, render, $ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, errorState } from '../ui/common.js';
import { list, markAllRead } from '../services/notifications.js';
import { errorMessage, reasonText } from '../lib/errors.js';
import { fmtRange, timeAgo } from '../lib/format.js';
import { refreshUnread } from '../ui/shell.js';
import { t } from '../lib/i18n.js';

const TEXT = {
  booking_requested: (d) => ({ icon: 'calendar', title: t('طلب حجز جديد', 'New booking request'), body: `${d.title} · ${fmtRange(d.check_in, d.check_out)}` }),
  booking_accepted: (d) => ({ icon: 'check', title: t('تم قبول حجزك 🎉', 'Your booking was accepted 🎉'), body: `${d.title} · ${fmtRange(d.check_in, d.check_out)}` }),
  booking_declined: (d) => ({ icon: 'x', title: t('تم رفض طلب الحجز', 'Booking request declined'), body: `${d.title}${d.reason ? ` · ${reasonText(d.reason)}` : ''}` }),
  booking_expired: (d) => ({ icon: 'clock', title: t('انتهت مهلة ردّ المالك', 'The owner did not reply in time'), body: `${d.title} · ${t('جرّب سكناً آخر', 'try another place')}` }),
  booking_cancelled: (d) => ({ icon: 'x', title: t('تم إلغاء حجز', 'A booking was cancelled'), body: `${d.title} · ${fmtRange(d.check_in, d.check_out)}` }),
  booking_completed: (d) => ({ icon: 'star', title: t('كيف كانت إقامتك؟', 'How was your stay?'), body: `${t('قيّم ', 'Rate ')}${d.title}` }),
  listing_submitted: (d) => ({ icon: 'building', title: t('إعلان بانتظار المراجعة', 'Listing waiting for review'), body: d.title }),
  listing_published: (d) => ({ icon: 'check', title: t('تم نشر إعلانك', 'Your listing is live'), body: d.title }),
  listing_rejected: (d) => ({ icon: 'alert', title: t('إعلانك يحتاج تعديلاً', 'Your listing needs changes'), body: `${d.title}${d.reason ? ` · ${d.reason}` : ''}` }),
};

export default async function notifications({ el, path }) {
  render(el, html`<div class="page-head"><h1>${t('الإشعارات', 'Notifications')}</h1></div><div id="body">${spinner()}</div>`);
  let rows;
  try { rows = await list(); } catch (err) { return render($('#body', el), errorState(errorMessage(err))); }
  render($('#body', el), rows.length ? html`
    <div class="list">
      ${rows.map((n) => {
        const m = (TEXT[n.type] ?? (() => ({ icon: 'bell', title: n.type, body: '' })))(n.data);
        return html`
          <a class="list-item" href="#${n.link || '/'}" style="text-decoration:none;color:inherit;${n.read_at ? '' : 'border-color:var(--primary);background:var(--primary-pale)'}">
            <div class="list-item-head">
              <span class="avatar">${icon(m.icon)}</span>
              <div class="main"><strong>${m.title}</strong><div class="muted">${m.body}</div></div>
              <span class="tiny nowrap">${timeAgo(n.created_at)}</span>
            </div>
          </a>`;
      })}
    </div>` : empty({ title: t('لا توجد إشعارات', 'No notifications'), body: t('سنعلمك هنا بكل جديد في حجوزاتك وإعلاناتك.', 'We will tell you here about anything new with your bookings and listings.'), iconName: 'bell' }));
  if (rows.some((n) => !n.read_at)) {
    await markAllRead().catch(() => {});
    refreshUnread(path);
  }
}
