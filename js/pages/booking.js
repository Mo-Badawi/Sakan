// Booking detail: what & when first, then what happens next, contact, price.
import { html, render, $ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, bookingBadge, photo, backLink, stars, celebrate, userText } from '../ui/common.js';
import { get, cancel, respond, party, addReview } from '../services/bookings.js';
import { photoUrl } from '../services/listings.js';
import { session } from '../lib/session.js';
import { errorMessage, reasonText } from '../lib/errors.js';
import { confirmDialog, promptDialog } from '../ui/modal.js';
import { toastError, toastSuccess } from '../ui/toast.js';
import { refresh } from '../lib/router.js';
import { t } from '../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../lib/l10n.js';
import { fmtDate, fmtDateTime, nightsLabel, money, timeLeft, whatsappLink, today, ROLES } from '../lib/format.js';

export default async function booking({ el, params, query }) {
  render(el, spinner());
  let b;
  let other;
  try {
    b = await get(params.id);
    if (b) other = await party(b.id);
  } catch (err) {
    return render(el, empty({ title: t('تعذّر التحميل', 'Could not load'), body: errorMessage(err), iconName: 'alert' }));
  }
  if (!b) return render(el, empty({ title: t('الحجز غير موجود', 'Booking not found'), iconName: 'calendar' }));

  const asStudent = b.student_id === session.user.id;
  const asOwner = b.owner_id === session.user.id;
  const isAdmin = session.is('admin');
  const back = asOwner ? backLink('#/owner/bookings', t('الحجوزات', 'Bookings'))
    : isAdmin ? backLink('#/admin/bookings', t('الحجوزات', 'Bookings'))
      : backLink('#/bookings', t('حجوزاتي', 'My bookings'));
  const canCancel = (b.status === 'requested' && (asStudent || isAdmin))
    || (b.status === 'accepted' && (b.check_in > today() || isAdmin));
  const canReview = asStudent && b.status === 'completed' && !b.review;
  const wa = other?.phone ? whatsappLink(other.phone, t(
    `مرحباً، بخصوص حجز "${listingTitle(b.listing)}" على سكن (${b.check_in} إلى ${b.check_out})`,
    `Hello, about the Sakan booking "${listingTitle(b.listing)}" (${b.check_in} to ${b.check_out})`)) : null;
  const justSent = query.sent === '1' && asStudent && b.status === 'requested';
  if (query.sent) history.replaceState(null, '', `#/bookings/${b.id}`); // celebrate once

  const steps = [
    { label: t('تم إرسال الطلب', 'Request sent'), at: b.created_at, done: true },
    b.status === 'declined' ? { label: t('رفض المالك الطلب', 'Owner declined'), at: b.responded_at, done: true, bad: true }
      : b.status === 'expired' ? { label: t('انتهت مهلة الرد', 'No reply in time'), at: b.expires_at, done: true, bad: true }
        : { label: t('قبول المالك', 'Owner accepted'), at: b.responded_at, done: ['accepted', 'completed'].includes(b.status) || (b.status === 'cancelled' && !!b.responded_at) },
    b.status === 'cancelled' ? { label: `${t('أُلغي الحجز', 'Cancelled')} (${ROLES[b.cancelled_by] ?? ''})`, at: b.cancelled_at, done: true, bad: true }
      : { label: t('الإقامة', 'The stay'), at: null, done: b.status === 'completed' },
  ];

  const statusNote = () => {
    if (b.status === 'requested') {
      return html`<div class="alert alert-warn">${icon('clock')}<div>
        <strong>${asOwner ? t('هذا الطلب بانتظار ردّك.', 'This request is waiting for your reply.') : t('طلبك بانتظار ردّ المالك.', 'Waiting for the owner to reply.')}</strong>
        ${timeLeft(b.expires_at)}.
        ${asStudent ? html`<br>${t('لا تدفع أي مبلغ قبل قبول الطلب.', 'Do not pay anything before the request is accepted.')}` : ''}</div></div>`;
    }
    if (b.status === 'accepted') {
      return html`<div class="alert alert-success">${icon('check')}<div>${asStudent
        ? t('تم تأكيد حجزك! تواصل مع المالك لترتيب موعد الوصول، وادفع له عند الوصول.', 'Your booking is confirmed! Contact the owner to arrange your arrival, and pay them when you arrive.')
        : t('الحجز مؤكَّد. تواصل مع الطالب لترتيب الوصول.', 'Booking confirmed. Contact the student to arrange arrival.')}</div></div>`;
    }
    if (b.status === 'declined' && b.decline_reason) return html`<div class="alert alert-error">${icon('info')}<div>${t('سبب الرفض:', 'Reason:')} ${userText(reasonText(b.decline_reason))}</div></div>`;
    if (b.status === 'cancelled' && b.cancel_reason) return html`<div class="alert alert-error">${icon('info')}<div>${t('سبب الإلغاء:', 'Cancellation reason:')} ${userText(reasonText(b.cancel_reason))}</div></div>`;
    return '';
  };

  render(el, html`
    ${back}
    <div class="page-head">
      <div><h1>${b.listing ? listingTitle(b.listing) : t('حجز', 'Booking')}</h1><p>${t('رقم الحجز', 'Booking no.')} <span class="ltr">${b.id.slice(0, 8).toUpperCase()}</span></p></div>
      ${bookingBadge(b.status)}
    </div>

    ${justSent ? celebrate({
      title: t('تم إرسال طلبك! 🎉', 'Request sent! 🎉'),
      body: t('سيردّ المالك خلال 24 ساعة، وسنرسل لك إشعاراً فور الرد. لا تدفع شيئاً الآن.',
        'The owner will reply within 24 hours and we will notify you right away. You pay nothing now.'),
    }) : ''}

    <div class="split">
      <div class="stack">
        ${statusNote()}

        ${asOwner && b.status === 'requested' ? html`
          <div class="card decide">
            <div><strong>${t('هل يناسبك هذا الطلب؟', 'Does this request work for you?')}</strong>
              <div class="muted tiny">${t('إذا قبلت، يظهر رقمك للطالب.', 'If you accept, the student sees your number.')}</div></div>
            <div class="row">
              <button class="btn btn-danger" data-action="decline">${icon('x')} ${t('رفض', 'Decline')}</button>
              <button class="btn btn-primary" data-action="accept">${icon('check')} ${t('قبول الطلب', 'Accept')}</button>
            </div>
          </div>` : ''}

        <div class="card">
          <a href="#/listing/${b.listing_id}" class="booking-row" style="margin-bottom:12px">
            <div class="thumb">${photo(photoUrl(b.cover_path))}</div>
            <div><h3>${listingTitle(b.listing)}</h3><div class="meta">${icon('pin', 'icon-sm')} ${listingArea(b.listing)}</div>
              <div class="tiny">${t('عرض الإعلان', 'View listing')} ${icon('chevronLeft', 'icon-sm')}</div></div>
          </a>
          <div class="stay-dates">
            <div><small>${t('الوصول', 'Check-in')}</small><strong>${fmtDate(b.check_in)}</strong></div>
            <div class="stay-nights">${nightsLabel(b.nights)}</div>
            <div><small>${t('المغادرة', 'Check-out')}</small><strong>${fmtDate(b.check_out)}</strong></div>
          </div>
          <p class="tiny mt-1 mb-0">${icon('users', 'icon-sm')} ${t('عدد الأشخاص:', 'Guests:')} ${b.guests}</p>
          ${b.message ? html`<hr class="divider"><div class="label">${t('رسالة الطالب', "Student's message")}</div><p class="prose mb-0">${userText(b.message)}</p>` : ''}
        </div>

        <div class="card">
          <h3>${asOwner ? t('الطالب', 'Student') : t('المالك', 'Owner')}</h3>
          <p class="mb-1"><strong>${nameL(other?.full_name) || '—'}</strong> ${other?.verified ? html`<span class="badge badge-primary">${t('موثّق', 'Verified')}</span>` : ''}</p>
          ${other?.phone ? html`
            <div class="contact-btns">
              <a class="btn btn-whatsapp" href="${wa}" target="_blank" rel="noopener">${icon('whatsapp')} ${t('واتساب', 'WhatsApp')}</a>
              <a class="btn btn-secondary" href="tel:${other.phone}">${icon('phone')} <span class="ltr">${other.phone}</span></a>
            </div>` : html`<p class="tiny mb-0">${icon('info', 'icon-sm')} ${t('يظهر رقم الهاتف بعد قبول الحجز.', 'The phone number appears once the booking is accepted.')}</p>`}
        </div>

        ${b.review ? html`<div class="card"><h3>${t('تقييمك', 'Your review')}</h3><div class="stars" style="color:var(--accent);font-size:1.25rem">${stars(b.review.rating)}</div>${b.review.comment ? html`<p class="mb-0">${userText(b.review.comment)}</p>` : ''}</div>` : ''}
        ${canReview ? html`
          <form class="card form" id="review-form">
            <h3 class="mb-0">${t('كيف كانت إقامتك؟', 'How was your stay?')}</h3>
            <p class="muted mb-0">${t('تقييمك يساعد الطلاب الآخرين ويكافئ المالكين الجيدين.', 'Your review helps other students and rewards good owners.')}</p>
            <div class="star-input" role="radiogroup" aria-label="${t('التقييم', 'Rating')}">
              ${[1, 2, 3, 4, 5].map((n) => html`<button type="button" data-star="${n}" aria-pressed="false" aria-label="${t(`${n} من 5`, `${n} out of 5`)}">${icon('star')}</button>`)}
            </div>
            <div class="field"><label for="rv-comment">${t('تعليقك (اختياري)', 'Your comment (optional)')}</label><textarea id="rv-comment" class="textarea" maxlength="1000" rows="3"></textarea></div>
            <button class="btn btn-primary" type="submit">${t('نشر التقييم', 'Post review')}</button>
          </form>` : ''}
      </div>

      <aside class="sticky stack">
        <div class="card">
          <h3>${t('حالة الحجز', 'Booking status')}</h3>
          <ol class="timeline">
            ${steps.map((s) => html`<li class="${s.done ? 'done' : ''} ${s.bad ? 'bad' : ''}"><span class="mark">${icon(s.bad ? 'x' : 'check')}</span>
              <div><strong>${s.label}</strong>${s.at && s.done ? html`<div class="tiny">${fmtDateTime(s.at)}</div>` : ''}</div></li>`)}
          </ol>
        </div>
        <div class="card">
          <h3>${t('المبلغ', 'Price')}</h3>
          <div class="price-lines">
            <div><span>${money(b.price_night)} × ${nightsLabel(b.nights)}</span><span>${money(b.nights * b.price_night)}</span></div>
            ${Number(b.total) < b.nights * b.price_night ? html`<div><span>${t('خصم أسبوعي', 'Weekly discount')}</span><span>− ${money(b.nights * b.price_night - b.total)}</span></div>` : ''}
            <div class="total"><span>${t('المجموع', 'Total')}</span><span>${money(b.total)}</span></div>
            ${asOwner || isAdmin ? html`<div class="muted"><span>${t('عمولة سكن', 'Sakan commission')} (${Math.round(b.commission_rate * 100)}%)</span><span>${money(b.commission_amount)}</span></div>` : ''}
          </div>
          <p class="tiny mt-1 mb-0">${asStudent
            ? t('تدفع المبلغ للمالك مباشرة عند الوصول.', 'You pay the owner directly when you arrive.')
            : t('يدفع الطالب عند الوصول. تُحتسب العمولة بعد اكتمال الإقامة.', 'The student pays on arrival. Commission is counted after the stay is completed.')}</p>
        </div>
        ${canCancel ? html`<button class="btn btn-danger btn-block" data-action="cancel">${t('إلغاء الحجز', 'Cancel booking')}</button>` : ''}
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
        const reason = await promptDialog({ title: t('إلغاء الحجز', 'Cancel booking'),
          body: b.status === 'accepted' ? t('سيتم إبلاغ الطرف الآخر فوراً.', 'The other side will be notified right away.') : '',
          label: t('سبب الإلغاء (اختياري)', 'Reason (optional)'), confirm: t('إلغاء الحجز', 'Cancel booking'), cancel: t('رجوع', 'Back'), danger: true });
        if (reason == null) return;
        await cancel(b.id, reason);
        toastSuccess(t('تم إلغاء الحجز', 'Booking cancelled'));
      } else if (a.dataset.action === 'accept') {
        if (!(await confirmDialog({ title: t('قبول طلب الحجز؟', 'Accept this request?'),
          body: t('سيظهر رقمك للطالب، وستُرفض تلقائياً أي طلبات أخرى لنفس الليالي.', 'The student will see your number, and other requests for the same nights will be declined automatically.'),
          confirm: t('قبول', 'Accept') }))) return;
        await respond(b.id, true);
        toastSuccess(t('تم قبول الحجز', 'Booking accepted'));
      } else if (a.dataset.action === 'decline') {
        const reason = await promptDialog({ title: t('رفض الطلب', 'Decline request'), label: t('السبب (يظهر للطالب)', 'Reason (shown to the student)'), confirm: t('رفض', 'Decline'), danger: true });
        if (reason == null) return;
        await respond(b.id, false, reason);
        toastSuccess(t('تم رفض الطلب', 'Request declined'));
      } else return;
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });

  $('#review-form', el)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!rating) return toastError(t('اختر عدد النجوم أولاً.', 'Pick a star rating first.'));
    try {
      await addReview({ booking: b, rating, comment: $('#rv-comment', el).value.trim() });
      toastSuccess(t('شكراً لتقييمك!', 'Thanks for your review!'));
      refresh();
    } catch (err) { toastError(errorMessage(err)); }
  });
}
