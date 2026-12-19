// Booking detail: status timeline, contact after acceptance, cancel, review.
import { html, render, $ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, bookingBadge, photo, backLink, stars } from '../ui/common.js';
import { get, cancel, respond, party, addReview } from '../services/bookings.js';
import { photoUrl } from '../services/listings.js';
import { session } from '../lib/session.js';
import { errorMessage, reasonText } from '../lib/errors.js';
import { confirmDialog, promptDialog } from '../ui/modal.js';
import { toastError, toastSuccess } from '../ui/toast.js';
import { refresh } from '../lib/router.js';
import { fmtDate, fmtDateTime, nightsLabel, money, timeLeft, whatsappLink, today, ROLES } from '../lib/format.js';

export default async function booking({ el, params }) {
  render(el, spinner());
  let b;
  let other;
  try {
    b = await get(params.id);
    if (b) other = await party(b.id);
  } catch (err) {
    return render(el, empty({ title: 'تعذّر التحميل', body: errorMessage(err), iconName: 'alert' }));
  }
  if (!b) return render(el, empty({ title: 'الحجز غير موجود', iconName: 'calendar' }));

  const asStudent = b.student_id === session.user.id;
  const asOwner = b.owner_id === session.user.id;
  const back = asOwner ? backLink('#/owner/bookings', 'الحجوزات') : session.is('admin') ? backLink('#/admin/bookings', 'الحجوزات') : backLink('#/bookings', 'حجوزاتي');
  const canCancel = (b.status === 'requested' && (asStudent || session.is('admin')))
    || (b.status === 'accepted' && (b.check_in > today() || session.is('admin')));
  const canReview = asStudent && b.status === 'completed' && !b.review;
  const wa = other?.phone ? whatsappLink(other.phone, `مرحباً، بخصوص حجز "${b.listing?.title}" على سكن (${b.check_in} إلى ${b.check_out})`) : null;

  const steps = [
    { label: 'تم إرسال الطلب', at: b.created_at, done: true },
    b.status === 'declined' ? { label: 'رفض المالك الطلب', at: b.responded_at, done: true, bad: true }
      : b.status === 'expired' ? { label: 'انتهت مهلة الرد', at: b.expires_at, done: true, bad: true }
        : { label: 'قبول المالك', at: b.responded_at, done: ['accepted', 'completed'].includes(b.status) || (b.status === 'cancelled' && !!b.responded_at) },
    b.status === 'cancelled' ? { label: `أُلغي الحجز (${ROLES[b.cancelled_by] ?? ''})`, at: b.cancelled_at, done: true, bad: true }
      : { label: 'الإقامة', at: null, done: b.status === 'completed' },
  ];

  render(el, html`
    ${back}
    <div class="page-head">
      <div><h1>${b.listing?.title ?? 'حجز'}</h1><p>رقم الحجز <span class="ltr">${b.id.slice(0, 8).toUpperCase()}</span></p></div>
      ${bookingBadge(b.status)}
    </div>

    <div class="split aside-first">
      <div class="stack">
        ${b.status === 'requested' ? html`
          <div class="alert alert-warn">${icon('clock')}<div>
            ${asOwner ? 'هذا الطلب بانتظار ردّك.' : 'طلبك بانتظار ردّ المالك.'} ${timeLeft(b.expires_at)}.
            ${asStudent ? html`<br>لا تدفع أي مبلغ قبل قبول الطلب.` : ''}</div></div>` : ''}
        ${b.status === 'accepted' ? html`
          <div class="alert alert-success">${icon('check')}<div>${asStudent ? 'تم تأكيد حجزك! تواصل مع المالك لترتيب موعد الوصول، وادفع له عند الوصول.' : 'الحجز مؤكَّد. تواصل مع الطالب لترتيب الوصول.'}</div></div>` : ''}
        ${b.status === 'declined' && b.decline_reason ? html`<div class="alert alert-error">${icon('info')}<div>سبب الرفض: ${reasonText(b.decline_reason)}</div></div>` : ''}
        ${b.status === 'cancelled' && b.cancel_reason ? html`<div class="alert alert-error">${icon('info')}<div>سبب الإلغاء: ${b.cancel_reason}</div></div>` : ''}

        <div class="card">
          <a href="#/listing/${b.listing_id}" class="booking-row" style="margin-bottom:12px">
            <div class="thumb">${photo(photoUrl(b.cover_path))}</div>
            <div><h3>${b.listing?.title}</h3><div class="meta">${icon('pin', 'icon-sm')} ${b.listing?.area}</div><div class="tiny">عرض الإعلان ←</div></div>
          </a>
          <dl class="kv">
            <dt>الوصول</dt><dd>${fmtDate(b.check_in)}</dd>
            <dt>المغادرة</dt><dd>${fmtDate(b.check_out)}</dd>
            <dt>المدة</dt><dd>${nightsLabel(b.nights)}</dd>
            <dt>عدد الأشخاص</dt><dd>${b.guests}</dd>
          </dl>
          ${b.message ? html`<hr class="divider"><div class="label">رسالة الطالب</div><p class="prose mb-0">${b.message}</p>` : ''}
        </div>

        <div class="card">
          <h3>حالة الحجز</h3>
          <ol class="timeline">
            ${steps.map((s) => html`<li class="${s.done ? 'done' : ''} ${s.bad ? 'bad' : ''}"><span class="mark">${icon(s.bad ? 'x' : 'check')}</span>
              <div><strong>${s.label}</strong>${s.at && s.done ? html`<div class="tiny">${fmtDateTime(s.at)}</div>` : ''}</div></li>`)}
          </ol>
        </div>

        ${b.review ? html`<div class="card"><h3>تقييمك</h3><div class="stars" style="color:var(--accent);font-size:1.25rem">${stars(b.review.rating)}</div>${b.review.comment ? html`<p class="mb-0">${b.review.comment}</p>` : ''}</div>` : ''}
        ${canReview ? html`
          <form class="card form" id="review-form">
            <h3 class="mb-0">قيّم إقامتك</h3>
            <p class="muted mb-0">تقييمك يساعد الطلاب الآخرين ويكافئ المالكين الجيدين.</p>
            <div class="star-input" role="radiogroup" aria-label="التقييم">
              ${[1, 2, 3, 4, 5].map((n) => html`<button type="button" data-star="${n}" aria-pressed="false" aria-label="${n} من 5">${icon('star')}</button>`)}
            </div>
            <div class="field"><label for="rv-comment">تعليقك (اختياري)</label><textarea id="rv-comment" class="textarea" maxlength="1000" rows="3"></textarea></div>
            <button class="btn btn-primary" type="submit">نشر التقييم</button>
          </form>` : ''}
      </div>

      <aside class="sticky stack">
        <div class="card">
          <h3>${asOwner ? 'الطالب' : 'المالك'}</h3>
          <p class="mb-1"><strong>${other?.full_name || '—'}</strong> ${other?.verified ? html`<span class="badge badge-olive">موثّق</span>` : ''}</p>
          ${other?.phone ? html`
            <div class="stack">
              <a class="btn btn-primary btn-block" href="${wa}" target="_blank" rel="noopener">${icon('whatsapp')} واتساب</a>
              <a class="btn btn-secondary btn-block" href="tel:${other.phone}">${icon('phone')} <span class="ltr">${other.phone}</span></a>
            </div>` : html`<p class="tiny mb-0">${icon('info', 'icon-sm')} يظهر رقم الهاتف بعد قبول الحجز.</p>`}
        </div>
        <div class="card">
          <h3>المبلغ</h3>
          <div class="price-lines">
            <div><span>${money(b.price_night)} × ${nightsLabel(b.nights)}</span><span>${money(b.nights * b.price_night)}</span></div>
            ${Number(b.total) < b.nights * b.price_night ? html`<div><span>خصم أسبوعي</span><span>− ${money(b.nights * b.price_night - b.total)}</span></div>` : ''}
            <div class="total"><span>المجموع</span><span>${money(b.total)}</span></div>
            ${asOwner || session.is('admin') ? html`<div class="muted"><span>عمولة سكن (${Math.round(b.commission_rate * 100)}%)</span><span>${money(b.commission_amount)}</span></div>` : ''}
          </div>
          <p class="tiny mt-1 mb-0">${asStudent ? 'تدفع المبلغ للمالك مباشرة عند الوصول.' : 'يدفع الطالب عند الوصول. تُحتسب العمولة بعد اكتمال الإقامة.'}</p>
        </div>
        ${asOwner && b.status === 'requested' ? html`
          <div class="card stack">
            <button class="btn btn-primary btn-block" data-action="accept">${icon('check')} قبول الطلب</button>
            <button class="btn btn-danger btn-block" data-action="decline">${icon('x')} رفض</button>
          </div>` : ''}
        ${canCancel ? html`<button class="btn btn-danger btn-block" data-action="cancel">إلغاء الحجز</button>` : ''}
      </aside>
    </div>`);

  let rating = 0;
  el.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-star]');
    if (s) {
      rating = Number(s.dataset.star);
      el.querySelectorAll('[data-star]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.star) <= rating)));
      return;
    }
    const a = e.target.closest('[data-action]');
    if (!a) return;
    try {
      if (a.dataset.action === 'cancel') {
        const reason = await promptDialog({ title: 'إلغاء الحجز', body: b.status === 'accepted' ? 'سيتم إبلاغ الطرف الآخر فوراً.' : '', label: 'سبب الإلغاء (اختياري)', confirm: 'إلغاء الحجز', danger: true });
        if (reason == null) return;
        await cancel(b.id, reason);
        toastSuccess('تم إلغاء الحجز');
      } else if (a.dataset.action === 'accept') {
        if (!(await confirmDialog({ title: 'قبول طلب الحجز؟', body: 'سيظهر رقمك للطالب، وستُرفض تلقائياً أي طلبات أخرى لنفس الليالي.', confirm: 'قبول' }))) return;
        await respond(b.id, true);
        toastSuccess('تم قبول الحجز');
      } else if (a.dataset.action === 'decline') {
        const reason = await promptDialog({ title: 'رفض الطلب', label: 'السبب (يظهر للطالب)', confirm: 'رفض', danger: true });
        if (reason == null) return;
        await respond(b.id, false, reason);
        toastSuccess('تم رفض الطلب');
      } else return;
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });

  $('#review-form', el)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!rating) return toastError('اختر عدد النجوم أولاً.');
    try {
      await addReview({ booking: b, rating, comment: $('#rv-comment', el).value.trim() });
      toastSuccess('شكراً لتقييمك!');
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });
}
