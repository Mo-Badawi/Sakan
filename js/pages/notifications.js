// Notification centre. Text is rendered here from the trigger's type + data.
import { html, render, $ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, errorState } from '../ui/common.js';
import { list, markAllRead } from '../services/notifications.js';
import { errorMessage, reasonText } from '../lib/errors.js';
import { fmtRange, timeAgo } from '../lib/format.js';
import { refreshUnread } from '../ui/shell.js';

const TEXT = {
  booking_requested: (d) => ({ icon: 'calendar', title: 'طلب حجز جديد', body: `${d.title} · ${fmtRange(d.check_in, d.check_out)}` }),
  booking_accepted: (d) => ({ icon: 'check', title: 'تم قبول حجزك 🎉', body: `${d.title} · ${fmtRange(d.check_in, d.check_out)}` }),
  booking_declined: (d) => ({ icon: 'x', title: 'تم رفض طلب الحجز', body: `${d.title}${d.reason ? ` · ${reasonText(d.reason)}` : ''}` }),
  booking_expired: (d) => ({ icon: 'clock', title: 'انتهت مهلة ردّ المالك', body: `${d.title} · جرّب سكناً آخر` }),
  booking_cancelled: (d) => ({ icon: 'x', title: 'تم إلغاء حجز', body: `${d.title} · ${fmtRange(d.check_in, d.check_out)}` }),
  booking_completed: (d) => ({ icon: 'star', title: 'كيف كانت إقامتك؟', body: `قيّم ${d.title}` }),
  listing_submitted: (d) => ({ icon: 'building', title: 'إعلان بانتظار المراجعة', body: d.title }),
  listing_published: (d) => ({ icon: 'check', title: 'تم نشر إعلانك', body: d.title }),
  listing_rejected: (d) => ({ icon: 'alert', title: 'إعلانك يحتاج تعديلاً', body: `${d.title}${d.reason ? ` · ${d.reason}` : ''}` }),
};

export default async function notifications({ el, path }) {
  render(el, html`<div class="page-head"><h1>الإشعارات</h1></div><div id="body">${spinner()}</div>`);
  let rows;
  try { rows = await list(); } catch (err) { return render($('#body', el), errorState(errorMessage(err))); }
  render($('#body', el), rows.length ? html`
    <div class="list">
      ${rows.map((n) => {
        const t = (TEXT[n.type] ?? (() => ({ icon: 'bell', title: n.type, body: '' })))(n.data);
        return html`
          <a class="list-item" href="#${n.link || '/'}" style="text-decoration:none;color:inherit;${n.read_at ? '' : 'border-color:var(--olive);background:var(--olive-pale)'}">
            <div class="list-item-head">
              <span class="avatar">${icon(t.icon)}</span>
              <div class="main"><strong>${t.title}</strong><div class="muted">${t.body}</div></div>
              <span class="tiny nowrap">${timeAgo(n.created_at)}</span>
            </div>
          </a>`;
      })}
    </div>` : empty({ title: 'لا توجد إشعارات', body: 'سنعلمك هنا بكل جديد في حجوزاتك وإعلاناتك.', iconName: 'bell' }));
  if (rows.some((n) => !n.read_at)) {
    await markAllRead().catch(() => {});
    refreshUnread(path);
  }
}
