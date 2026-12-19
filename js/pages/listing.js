// Listing detail + booking request.
import { html, render, $ } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { spinner, empty, rating, avatar, photo, verifiedBadge, listingBadge, backLink, stars } from '../ui/common.js';
import { createCalendar } from '../ui/calendar.js';
import { getListing, getUnavailable, getReviews, photoUrl, approve, reject } from '../services/listings.js';
import { request } from '../services/bookings.js';
import { getSettings } from '../services/meta.js';
import { favoriteIds, toggleFavorite } from '../services/favorites.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { navigate } from '../lib/router.js';
import { toastError, toastSuccess } from '../ui/toast.js';
import { promptDialog } from '../ui/modal.js';
import {
  money, fmtDate, today, nightsBetween, nightsLabel, calcTotal, distanceLabel, timeAgo,
  AMENITIES, GENDERS, LISTING_TYPES,
} from '../lib/format.js';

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
    return render(el, empty({ title: 'تعذّر تحميل السكن', body: errorMessage(err), iconName: 'alert' }));
  }
  if (!listing) {
    return render(el, empty({ title: 'السكن غير موجود', body: 'ربما تم إيقاف الإعلان أو حذفه.', iconName: 'building',
      action: html`<a class="btn btn-primary" href="#/">تصفّح السكنات</a>` }));
  }

  const isOwner = session.user?.id === listing.owner_id;
  const isAdmin = session.is('admin');
  const canBook = listing.status === 'published' && !isOwner;
  const state = {
    start: query.in && query.in >= today() ? query.in : null,
    end: query.out || null,
    guests: 1,
  };
  if (!state.start || !state.end || state.end <= state.start) { state.start = null; state.end = null; }
  const favs = session.is('student') ? await favoriteIds(session.user.id).catch(() => new Set()) : null;
  const photos = listing.photos.map((p) => photoUrl(p.path));

  render(el, html`
    ${backLink('#/', 'العودة للنتائج')}
    ${listing.status !== 'published' ? html`
      <div class="alert alert-warn mb-2" role="status">${icon('info')}
        <div>هذا الإعلان ${listingBadge(listing.status)} ولا يظهر للطلاب حالياً.
          ${listing.status === 'rejected' && listing.rejection_reason ? html`<br>سبب الرفض: ${listing.rejection_reason}` : ''}</div>
      </div>` : ''}
    ${isAdmin && listing.status === 'pending' ? html`
      <div class="card mb-2 row-between" id="moderation">
        <div><strong>مراجعة الإعلان</strong><div class="muted">تحقّق من الصور والعنوان والسعر قبل النشر.</div></div>
        <div class="row">
          <button class="btn btn-danger" data-action="reject">${icon('x')} رفض</button>
          <button class="btn btn-primary" data-action="approve">${icon('check')} نشر الإعلان</button>
        </div>
      </div>` : ''}

    <div class="gallery detail-gallery">
      <div class="gallery-track" id="gallery" tabindex="0" aria-label="صور السكن">
        ${photos.length ? photos.map((u, i) => html`<img src="${u}" alt="صورة ${i + 1} من ${photos.length}" ${i ? 'loading="lazy"' : ''}>`) : html`<div>${photo(null)}</div>`}
      </div>
      ${photos.length > 1 ? html`
        <span class="gallery-count" id="gallery-count" dir="ltr">1 / ${photos.length}</span>
        <button class="icon-btn gallery-nav prev" data-gal="-1" aria-label="الصورة السابقة">${icon('chevronRight')}</button>
        <button class="icon-btn gallery-nav next" data-gal="1" aria-label="الصورة التالية">${icon('chevronLeft')}</button>` : ''}
      ${favs ? html`<button class="fav-btn" data-action="fav" aria-pressed="${favs.has(listing.id)}" aria-label="المفضلة">${icon('heart')}</button>` : ''}
    </div>

    <div class="split">
      <div>
        <div class="detail-title">
          <h1>${listing.title}</h1>
          <div class="facts">
            <span>${icon('pin', 'icon-sm')} ${listing.area}، ${listing.university.city_ar}</span>
            <span>${icon('building', 'icon-sm')} ${listing.university.name_ar}</span>
            ${listing.distance_m != null ? html`<span>${distanceLabel(listing.distance_m)}</span>` : ''}
            <span>${rating(listing.rating_avg, listing.rating_count)}</span>
          </div>
          <div class="tag-list mt-1">
            <span class="badge badge-olive">${LISTING_TYPES[listing.type]}</span>
            <span class="badge">${GENDERS[listing.gender]}</span>
            <span class="badge">حتى ${listing.capacity} ${listing.capacity === 1 ? 'شخص' : 'أشخاص'}</span>
            ${listing.min_nights > 1 ? html`<span class="badge badge-accent">أقل مدة ${nightsLabel(listing.min_nights)}</span>` : ''}
          </div>
        </div>

        <hr class="divider">
        <div class="host">
          ${avatar(listing.owner?.display_name, 'avatar-lg')}
          <div>
            <strong>المالك: ${listing.owner?.display_name || '—'}</strong>
            <small>على سكن منذ ${listing.owner ? new Date(listing.owner.created_at).getFullYear() : ''}</small>
          </div>
          ${listing.owner?.verified ? verifiedBadge() : ''}
        </div>

        ${listing.description ? html`<section class="section"><h2>عن السكن</h2><p class="prose">${listing.description}</p></section>` : ''}

        ${listing.amenities.length ? html`
          <section class="section"><h2>المرافق</h2>
            <div class="amenities">${listing.amenities.map((a) => html`<div class="amenity">${icon(AMENITIES[a]?.icon)} ${AMENITIES[a]?.label ?? a}</div>`)}</div>
          </section>` : ''}

        ${listing.rules ? html`<section class="section"><h2>قواعد السكن</h2><p class="prose">${listing.rules}</p></section>` : ''}

        <section class="section" id="dates">
          <h2>التوفّر</h2>
          <p class="muted">اختر تاريخ الوصول ثم تاريخ المغادرة. الأيام المحجوزة أو المغلقة غير متاحة.</p>
          <div class="card" id="calendar"></div>
        </section>

        <section class="section">
          <h2>التقييمات ${listing.rating_count ? html`<span class="rating">${icon('star', 'icon-fill')} ${Number(listing.rating_avg).toFixed(1)}</span>` : ''}</h2>
          ${reviews.length ? reviews.map((r) => html`
            <div class="review">
              <div class="row-between"><strong>${r.author}</strong><span class="tiny">${timeAgo(r.created_at)}</span></div>
              <div class="stars" aria-label="${r.rating} من 5">${stars(r.rating)}</div>
              ${r.comment ? html`<p class="mb-0">${r.comment}</p>` : ''}
            </div>`) : html`<p class="muted">لا توجد تقييمات بعد. التقييم متاح فقط لمن أقام في السكن.</p>`}
        </section>
      </div>

      <aside class="sticky">
        <div class="card booking-box" id="booking-box"></div>
      </aside>
    </div>

    <div class="mobile-book-bar">
      <div><span class="price">${money(listing.price_night)}</span> <small class="tiny">/ ليلة</small></div>
      <button class="btn btn-primary" data-action="jump">${canBook ? 'احجز الآن' : 'التفاصيل'}</button>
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
      action = html`<a class="btn btn-secondary btn-block" href="#/owner/listings/${listing.id}/edit">${icon('edit')} تعديل إعلانك</a>`;
    } else if (!canBook) {
      action = html`<p class="muted text-center mb-0">الحجز غير متاح لهذا الإعلان حالياً.</p>`;
    } else if (!session.signedIn) {
      action = html`<a class="btn btn-primary btn-block btn-lg" href="#/login?next=${encodeURIComponent(`/listing/${listing.id}${state.start && state.end ? `?in=${state.start}&out=${state.end}` : ''}`)}">سجّل الدخول لإرسال طلب الحجز</a>`;
    } else if (!session.is('student')) {
      action = html`<p class="muted text-center mb-0">الحجز متاح لحسابات الطلاب فقط.</p>`;
    } else {
      action = html`
        <div class="field">
          <label for="bk-msg">رسالة للمالك (اختياري)</label>
          <textarea id="bk-msg" class="textarea" maxlength="500" rows="3" placeholder="مثلاً: أنا طالبة سنة ثانية، أداوم الأحد والإثنين."></textarea>
        </div>
        <button class="btn btn-primary btn-block btn-lg" data-action="request" ${!nights || tooShort || tooLong ? 'disabled' : ''}>أرسل طلب الحجز</button>`;
    }

    render(box, html`
      <div class="row-between">
        <div><span class="price">${money(listing.price_night)}</span> <small class="tiny">/ ليلة</small></div>
        ${listing.price_week ? html`<span class="badge badge-accent">${money(listing.price_week)} / أسبوع</span>` : ''}
      </div>
      <div class="date-summary mt-2">
        <button type="button" data-action="jump-cal"><small>الوصول</small><strong>${state.start ? fmtDate(state.start) : 'أضف تاريخاً'}</strong></button>
        <button type="button" data-action="jump-cal"><small>المغادرة</small><strong>${state.end ? fmtDate(state.end) : 'أضف تاريخاً'}</strong></button>
      </div>
      ${canBook && session.is('student') ? html`
        <div class="row-between mt-2">
          <span class="label">عدد الأشخاص</span>
          <div class="stepper">
            <button type="button" data-guests="-1" aria-label="إنقاص" ${state.guests <= 1 ? 'disabled' : ''}>−</button>
            <output aria-live="polite">${state.guests}</output>
            <button type="button" data-guests="1" aria-label="زيادة" ${state.guests >= listing.capacity ? 'disabled' : ''}>+</button>
          </div>
        </div>` : ''}
      ${nights ? html`
        <div class="price-lines mt-2" id="price-lines">
          <div><span>${money(listing.price_night)} × ${nightsLabel(nights)}</span><span>${money(plain)}</span></div>
          ${total < plain ? html`<div><span>خصم السعر الأسبوعي</span><span>− ${money(plain - total)}</span></div>` : ''}
          <div class="total"><span>المجموع</span><span id="total">${money(total)}</span></div>
        </div>
        ${tooShort ? html`<div class="alert alert-warn mt-1">${icon('info')} أقل مدة لهذا السكن ${nightsLabel(listing.min_nights)}.</div>` : ''}
        ${tooLong ? html`<div class="alert alert-warn mt-1">${icon('info')} أقصى مدة للحجز ${nightsLabel(settings.max_nights)}.</div>` : ''}
      ` : ''}
      <div class="mt-2 stack">${action}</div>
      ${canBook ? html`<p class="tiny mt-2 mb-0">${icon('info', 'icon-sm')} لا تدفع شيئاً الآن. يردّ المالك خلال ${settings.request_ttl_hours} ساعة، وبعد القبول يظهر رقمه وتدفع له عند الوصول.</p>` : ''}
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
      // RTL: scrollLeft is 0 at the start and negative going forward.
      track.scrollBy({ left: -Number(gal.dataset.gal) * track.clientWidth, behavior: 'smooth' });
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
        try { await toggleFavorite(session.user.id, listing.id, on); toastSuccess(on ? 'أُضيف إلى المفضلة' : 'أُزيل من المفضلة'); } catch (err) { a.setAttribute('aria-pressed', String(!on)); toastError(errorMessage(err)); }
        break;
      }
      case 'request': {
        a.disabled = true;
        try {
          const b = await request({
            listingId: listing.id, checkIn: state.start, checkOut: state.end,
            guests: state.guests, message: $('#bk-msg', el)?.value,
          });
          toastSuccess('تم إرسال طلب الحجز. سنعلمك فور ردّ المالك.');
          navigate(`/bookings/${b.id}`);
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
        try { await approve(listing.id); toastSuccess('تم نشر الإعلان'); navigate('/admin/listings'); } catch (err) { toastError(errorMessage(err)); }
        break;
      case 'reject': {
        const reason = await promptDialog({ title: 'رفض الإعلان', label: 'سبب الرفض (يظهر للمالك)', required: true, confirm: 'رفض', danger: true,
          placeholder: 'مثلاً: الصور غير واضحة، يرجى إضافة صور للحمام والمطبخ.' });
        if (reason == null) return;
        try { await reject(listing.id, reason); toastSuccess('تم رفض الإعلان وإبلاغ المالك'); navigate('/admin/listings'); } catch (err) { toastError(errorMessage(err)); }
        break;
      }
      default:
    }
  });
}
