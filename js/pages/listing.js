// Listing detail + booking request.
import { html, render, $ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, rating, avatar, photo, verifiedBadge, listingBadge, backLink, stars, userText, demoBadge } from '../ui/common.js';
import { listingTitle, listingArea, listingText, nameL } from '../lib/l10n.js';
import { createCalendar } from '../ui/calendar.js';
import { getListing, getUnavailable, getReviews, photoUrl, approve, reject } from '../services/listings.js';
import { request } from '../services/bookings.js';
import { getSettings } from '../services/meta.js';
import { favoriteIds, toggleFavorite } from '../services/favorites.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { navigate } from '../lib/router.js';
import { t, isEn } from '../lib/i18n.js';
import { toastError, toastSuccess } from '../ui/toast.js';
import { promptDialog } from '../ui/modal.js';
import {
  money, fmtDate, today, nightsBetween, nightsLabel, calcTotal, distanceLabel, timeAgo,
  AMENITIES, GENDERS, LISTING_TYPES, uniName, uniCity,
} from '../lib/format.js';

function textSection(title, { text, original }) {
  if (!text && !original) return '';
  return html`<section class="detail-section"><h2>${title}</h2><p class="prose mb-0">${text || userText(original)}</p></section>`;
}

export default async function listingPage({ el, params, query }) {
  render(el, spinner());
  let listing;
  let ranges;
  let reviews;
  let settings;
  try {
    [listing, ranges, reviews, settings] = await Promise.all([
      getListing(params.id), getUnavailable(params.id), getReviews(params.id), getSettings(),
    ]);
  } catch (err) {
    return render(el, empty({ title: t('تعذّر تحميل السكن', 'Could not load this place'), body: errorMessage(err), iconName: 'alert' }));
  }
  if (!listing) {
    return render(el, empty({ title: t('السكن غير موجود', 'Place not found'), body: t('ربما تم إيقاف الإعلان أو حذفه.', 'The listing may have been paused or removed.'), iconName: 'building',
      action: html`<a class="btn btn-primary" href="#/">${t('تصفّح السكنات', 'Browse places')}</a>` }));
  }

  const isOwner = session.user?.id === listing.owner_id;
  const isAdmin = session.is('admin');
  const canBook = listing.status === 'published' && !isOwner && !listing.is_demo;
  const state = {
    start: query.in && query.in >= today() ? query.in : null,
    end: query.out || null,
    guests: 1,
  };
  if (!state.start || !state.end || state.end <= state.start) { state.start = null; state.end = null; }
  const favs = session.is('student') ? await favoriteIds(session.user.id).catch(() => new Set()) : null;
  const photos = listing.photos.map((p) => photoUrl(p.path));

  render(el, html`
    ${backLink('#/', t('العودة للنتائج', 'Back to results'))}
    ${listing.status !== 'published' ? html`
      <div class="alert alert-warn mb-2" role="status">${icon('info')}
        <div>${t('هذا الإعلان', 'This listing is')} ${listingBadge(listing.status)} ${t('ولا يظهر للطلاب حالياً.', 'and is not visible to students.')}
          ${listing.status === 'rejected' && listing.rejection_reason ? html`<br>${t('سبب الرفض:', 'Reason:')} ${userText(listing.rejection_reason)}` : ''}</div>
      </div>` : ''}
    ${isAdmin && listing.status === 'pending' ? html`
      <div class="card mb-2 row-between" id="moderation">
        <div><strong>${t('مراجعة الإعلان', 'Review this listing')}</strong><div class="muted">${t('تحقّق من الصور والعنوان والسعر قبل النشر.', 'Check the photos, title and price before publishing.')}</div></div>
        <div class="row">
          <button class="btn btn-danger" data-action="reject">${icon('x')} ${t('رفض', 'Reject')}</button>
          <button class="btn btn-primary" data-action="approve">${icon('check')} ${t('نشر الإعلان', 'Publish')}</button>
        </div>
      </div>` : ''}

    <div class="gallery detail-gallery">
      <div class="gallery-track" id="gallery" tabindex="0" aria-label="${t('صور السكن', 'Photos')}">
        ${photos.length ? photos.map((u, i) => html`<img src="${u}" alt="${t(`صورة ${i + 1} من ${photos.length}`, `Photo ${i + 1} of ${photos.length}`)}" ${i ? 'loading="lazy"' : ''}>`) : html`<div>${photo(null)}</div>`}
      </div>
      ${photos.length > 1 ? html`
        <span class="gallery-count" id="gallery-count" dir="ltr">1 / ${photos.length}</span>
        <button class="icon-btn gallery-nav prev" data-gal="-1" aria-label="${t('الصورة السابقة', 'Previous photo')}">${icon('chevronRight')}</button>
        <button class="icon-btn gallery-nav next" data-gal="1" aria-label="${t('الصورة التالية', 'Next photo')}">${icon('chevronLeft')}</button>` : ''}
      ${favs ? html`<button class="fav-btn" data-action="fav" aria-pressed="${favs.has(listing.id)}" aria-label="${t('المفضلة', 'Save')}">${icon('heart')}</button>` : ''}
    </div>

    <div class="split">
      <div>
        <div class="detail-title">
          ${listing.is_demo ? html`<div class="mb-1">${demoBadge()}</div>` : ''}
          <h1>${listingTitle(listing)}</h1>
          <div class="facts">
            <span>${icon('pin', 'icon-sm')} ${listingArea(listing)}${t('، ', ', ')}${uniCity(listing.university)}</span>
            <span>${icon('building', 'icon-sm')} ${uniName(listing.university)}${listing.distance_m != null ? html` · ${distanceLabel(listing.distance_m)}` : ''}</span>
            <span>${rating(listing.rating_avg, listing.rating_count)}</span>
          </div>
        </div>

        <div class="key-facts">
          <div class="key-fact">${icon('bed')}<small>${t('النوع', 'Type')}</small><strong>${LISTING_TYPES[listing.type]}</strong></div>
          <div class="key-fact">${icon('users')}<small>${t('مخصّص لـ', 'For')}</small><strong>${GENDERS[listing.gender]}</strong></div>
          <div class="key-fact">${icon('user')}<small>${t('السعة', 'Capacity')}</small><strong>${t(`حتى ${listing.capacity} ${listing.capacity === 1 ? 'شخص' : 'أشخاص'}`, `Up to ${listing.capacity} ${listing.capacity === 1 ? 'person' : 'people'}`)}</strong></div>
          <div class="key-fact">${icon('clock')}<small>${t('أقل مدة', 'Min. stay')}</small><strong>${nightsLabel(listing.min_nights)}</strong></div>
        </div>

        <div class="host-card">
          ${avatar(listing.owner?.display_name, 'avatar-lg')}
          <div class="host-text">
            <strong>${t('المالك:', 'Hosted by')} ${nameL(listing.owner?.display_name) || '—'}</strong>
            <small>${t('على سكن منذ', 'On Sakan since')} ${listing.owner ? new Date(listing.owner.created_at).getFullYear() : ''}</small>
          </div>
          ${listing.owner?.verified ? verifiedBadge() : ''}
        </div>

        ${textSection(t('عن السكن', 'About this place'), listingText(listing, 'description'))}

        ${listing.amenities.length ? html`
          <section class="detail-section"><h2>${t('المرافق', 'Amenities')}</h2>
            <div class="amenities">${listing.amenities.map((a) => html`<div class="amenity"><span class="amenity-icon">${icon(AMENITIES[a]?.icon)}</span>${AMENITIES[a]?.label ?? a}</div>`)}</div>
          </section>` : ''}

        ${textSection(t('قواعد السكن', 'House rules'), listingText(listing, 'rules'))}

        <section class="detail-section" id="dates">
          <h2>${t('التوفّر', 'Availability')}</h2>
          <p class="muted">${t('اختر تاريخ الوصول ثم تاريخ المغادرة. الأيام المحجوزة أو المغلقة غير متاحة.', 'Pick a check-in date, then a check-out date. Booked or closed days are not available.')}</p>
          <div class="card" id="calendar"></div>
        </section>
      </div>

      <aside class="sticky">
        <div class="card booking-box" id="booking-box"></div>
      </aside>
    </div>

    <section class="detail-section reviews-section">
      <h2>${t('التقييمات', 'Reviews')} ${listing.rating_count ? html`<span class="rating">${icon('star', 'icon-fill')} ${Number(listing.rating_avg).toFixed(1)} <span class="tiny">(${listing.rating_count})</span></span>` : ''}</h2>
      ${reviews.length ? html`<div class="reviews-grid">${reviews.map((r) => html`
        <div class="review">
          <div class="review-head">${avatar(r.author)}<div><strong>${nameL(r.author)}</strong><span class="tiny">${timeAgo(r.created_at)}</span></div>
            <div class="stars" aria-label="${t(`${r.rating} من 5`, `${r.rating} out of 5`)}">${stars(r.rating)}</div></div>
          ${r.comment ? html`<p class="mb-0">${userText(r.comment)}</p>` : ''}
        </div>`)}</div>` : html`<p class="muted mb-0">${t('لا توجد تقييمات بعد. التقييم متاح فقط لمن أقام في السكن.', 'No reviews yet. Only guests who stayed here can leave one.')}</p>`}
    </section>

    <div class="mobile-book-bar">
      <div><span class="price">${money(listing.price_night)}</span> <small class="tiny">/ ${t('ليلة', 'night')}</small></div>
      <button class="btn btn-primary" data-action="jump">${canBook ? t('احجز الآن', 'Book now') : t('التفاصيل', 'Details')}</button>
    </div>
  `);

  const box = $('#booking-box', el);

  function drawBox() {
    const nights = state.start && state.end ? nightsBetween(state.start, state.end) : 0;
    const total = nights ? calcTotal(listing.price_night, listing.price_week, nights) : 0;
    const plain = nights * Number(listing.price_night);
    const tooShort = nights && nights < listing.min_nights;
    const tooLong = nights > settings.max_nights;

    let action;
    if (isOwner) {
      action = html`<a class="btn btn-secondary btn-block" href="#/owner/listings/${listing.id}/edit">${icon('edit')} ${t('تعديل إعلانك', 'Edit your listing')}</a>`;
    } else if (listing.is_demo) {
      action = html`<div class="alert alert-info mb-0" id="demo-note">${icon('sparkle')}
        <div><strong>${t('هذا إعلان تجريبي', 'This is a sample listing')}</strong><br>${t('يوضّح لك شكل السكنات على سكن، ولا يمكن حجزه. تصفّح السكنات الحقيقية من الصفحة الرئيسية.', 'It shows what places on Sakan look like and can\'t be booked. Browse real places on the home page.')}</div></div>
        <a class="btn btn-secondary btn-block" href="#/">${t('تصفّح السكنات', 'Browse places')}</a>`;
    } else if (!canBook) {
      action = html`<p class="muted text-center mb-0">${t('الحجز غير متاح لهذا الإعلان حالياً.', 'Booking is not available for this listing right now.')}</p>`;
    } else if (!session.signedIn) {
      action = html`<a class="btn btn-primary btn-block btn-lg" href="#/login?next=${encodeURIComponent(`/listing/${listing.id}${state.start && state.end ? `?in=${state.start}&out=${state.end}` : ''}`)}">${t('سجّل الدخول لإرسال طلب الحجز', 'Log in to request this place')}</a>`;
    } else if (!session.is('student')) {
      action = html`<p class="muted text-center mb-0">${t('الحجز متاح لحسابات الطلاب فقط.', 'Only student accounts can book.')}</p>`;
    } else {
      action = html`
        <div class="field">
          <label for="bk-msg">${t('رسالة للمالك (اختياري)', 'Message to the owner (optional)')}</label>
          <textarea id="bk-msg" class="textarea" maxlength="500" rows="3" placeholder="${t('مثلاً: أنا طالبة سنة ثانية، أداوم الأحد والإثنين.', 'e.g. I am a second-year student, on campus Sundays and Mondays.')}"></textarea>
        </div>
        <button class="btn btn-primary btn-block btn-lg" data-action="request" ${!nights || tooShort || tooLong ? 'disabled' : ''}>${nights ? t('أرسل طلب الحجز', 'Send booking request') : t('اختر التواريخ أولاً', 'Pick your dates first')}</button>`;
    }

    render(box, html`
      <div class="row-between">
        <div><span class="price">${money(listing.price_night)}</span> <small class="tiny">/ ${t('ليلة', 'night')}</small></div>
        ${listing.price_week ? html`<span class="badge badge-accent">${money(listing.price_week)} / ${t('أسبوع', 'week')}</span>` : ''}
      </div>
      <div class="date-summary mt-2">
        <button type="button" data-action="jump-cal"><small>${t('الوصول', 'Check-in')}</small><strong>${state.start ? fmtDate(state.start) : t('أضف تاريخاً', 'Add date')}</strong></button>
        <button type="button" data-action="jump-cal"><small>${t('المغادرة', 'Check-out')}</small><strong>${state.end ? fmtDate(state.end) : t('أضف تاريخاً', 'Add date')}</strong></button>
      </div>
      ${canBook && session.is('student') ? html`
        <div class="row-between mt-2">
          <span class="label">${t('عدد الأشخاص', 'Guests')}</span>
          <div class="stepper">
            <button type="button" data-guests="-1" aria-label="${t('إنقاص', 'Fewer')}" ${state.guests <= 1 ? 'disabled' : ''}>−</button>
            <output aria-live="polite">${state.guests}</output>
            <button type="button" data-guests="1" aria-label="${t('زيادة', 'More')}" ${state.guests >= listing.capacity ? 'disabled' : ''}>+</button>
          </div>
        </div>` : ''}
      ${nights ? html`
        <div class="price-lines mt-2" id="price-lines">
          <div><span>${money(listing.price_night)} × ${nightsLabel(nights)}</span><span>${money(plain)}</span></div>
          ${total < plain ? html`<div><span>${t('خصم السعر الأسبوعي', 'Weekly price discount')}</span><span>− ${money(plain - total)}</span></div>` : ''}
          <div class="total"><span>${t('المجموع', 'Total')}</span><span id="total">${money(total)}</span></div>
        </div>
        ${tooShort ? html`<div class="alert alert-warn mt-1">${icon('info')} ${t('أقل مدة لهذا السكن', 'Minimum stay here is')} ${nightsLabel(listing.min_nights)}.</div>` : ''}
        ${tooLong ? html`<div class="alert alert-warn mt-1">${icon('info')} ${t('أقصى مدة للحجز', 'Maximum stay is')} ${nightsLabel(settings.max_nights)}.</div>` : ''}
      ` : ''}
      <div class="mt-2 stack">${action}</div>
      ${canBook ? html`<p class="tiny mt-2 mb-0">${icon('info', 'icon-sm')} ${t(`لا تدفع شيئاً الآن. يردّ المالك خلال ${settings.request_ttl_hours} ساعة، وبعد القبول يظهر رقمه وتدفع له عند الوصول.`, `You pay nothing now. The owner replies within ${settings.request_ttl_hours} hours; once accepted you see their number and pay on arrival.`)}</p>` : ''}
    `);
  }

  const cal = createCalendar($('#calendar', el), {
    ranges, start: state.start, end: state.end, minNights: listing.min_nights,
    onChange: ({ start, end }) => {
      state.start = start;
      state.end = end;
      history.replaceState(null, '', `#/listing/${listing.id}${start && end ? `?in=${start}&out=${end}` : ''}`);
      drawBox();
    },
  });
  drawBox();

  // gallery counter
  const track = $('#gallery', el);
  track?.addEventListener('scroll', () => {
    const i = Math.round(Math.abs(track.scrollLeft) / track.clientWidth) + 1;
    const c = $('#gallery-count', el);
    if (c) c.textContent = `${i} / ${photos.length}`;
  }, { passive: true });

  el.addEventListener('click', async (e) => {
    const gal = e.target.closest('[data-gal]');
    if (gal) {
      // RTL: scrollLeft is 0 at the start and negative going forward; LTR: positive.
      track.scrollBy({ left: (isEn ? 1 : -1) * Number(gal.dataset.gal) * track.clientWidth, behavior: 'smooth' });
      return;
    }
    const g = e.target.closest('[data-guests]');
    if (g) {
      state.guests = Math.min(listing.capacity, Math.max(1, state.guests + Number(g.dataset.guests)));
      return drawBox();
    }
    const a = e.target.closest('[data-action]');
    if (!a) return;
    switch (a.dataset.action) {
      case 'jump':
        (canBook && state.start && state.end ? box : $('#dates', el)).scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      case 'jump-cal':
        $('#dates', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      case 'fav': {
        const on = a.getAttribute('aria-pressed') !== 'true';
        a.setAttribute('aria-pressed', String(on));
        try { await toggleFavorite(session.user.id, listing.id, on); a.classList.toggle('pop', on); toastSuccess(on ? t('أُضيف إلى المفضلة', 'Saved') : t('أُزيل من المفضلة', 'Removed from saved')); } catch (err) { a.setAttribute('aria-pressed', String(!on)); toastError(errorMessage(err)); }
        break;
      }
      case 'request': {
        a.disabled = true;
        try {
          const b = await request({
            listingId: listing.id, checkIn: state.start, checkOut: state.end,
            guests: state.guests, message: $('#bk-msg', el)?.value,
          });
          navigate(`/bookings/${b.id}`, { sent: '1' }); // the booking page celebrates
        } catch (err) {
          a.disabled = false;
          if (err.message === 'PHONE_REQUIRED') {
            toastError(errorMessage(err));
            return navigate('/profile', { next: `/listing/${listing.id}` });
          }
          toastError(errorMessage(err));
          if (err.message === 'DATES_UNAVAILABLE') {
            cal.setRanges(await getUnavailable(listing.id));
            cal.clear();
          }
        }
        break;
      }
      case 'approve':
        try { await approve(listing.id); toastSuccess(t('تم نشر الإعلان', 'Listing published')); navigate('/admin/listings'); } catch (err) { toastError(errorMessage(err)); }
        break;
      case 'reject': {
        const reason = await promptDialog({ title: t('رفض الإعلان', 'Reject listing'), label: t('سبب الرفض (يظهر للمالك)', 'Reason (shown to the owner)'), required: true, confirm: t('رفض', 'Reject'), danger: true,
          placeholder: t('مثلاً: الصور غير واضحة، يرجى إضافة صور للحمام والمطبخ.', 'e.g. Photos are unclear; please add photos of the bathroom and kitchen.') });
        if (reason == null) return;
        try { await reject(listing.id, reason); toastSuccess(t('تم رفض الإعلان وإبلاغ المالك', 'Listing rejected; the owner was notified')); navigate('/admin/listings'); } catch (err) { toastError(errorMessage(err)); }
        break;
      }
      default:
    }
  });
}
