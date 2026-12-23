import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, errorState, empty } from '../../ui/common.js';
import { ownerStats, forOwner } from '../../services/bookings.js';
import { getMyListings } from '../../services/listings.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { money, firstName } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../../lib/l10n.js';
import { requestCard, bindRequestActions } from './bookings.js';

export default async function dashboard({ el }) {
  const p = session.profile;
  render(el, html`
    <div class="page-head">
      <div><h1>${t(`أهلاً ${nameL(firstName(p.full_name))} 👋`, `Hi ${nameL(firstName(p.full_name))} 👋`)}</h1><p>${t('هذه لوحة التحكم الخاصة بسكنك.', 'Here is how your places are doing.')}</p></div>
      <a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} ${t('إضافة سكن', 'Add a place')}</a>
    </div>
    <div id="body">${spinner()}</div>`);
  const body = $('#body', el);
  let stats;
  let bookings;
  let listings;
  try {
    [stats, bookings, listings] = await Promise.all([ownerStats(), forOwner(p.id), getMyListings(p.id)]);
  } catch (err) { return render(body, errorState(errorMessage(err))); }

  const requests = bookings.filter((b) => b.status === 'requested');
  const attention = listings.filter((l) => l.status === 'rejected' || l.status === 'draft');

  const draw = () => render(body, html`
    ${!p.verified ? html`<div class="alert alert-info mb-2">${icon('shield')}<div><strong>${t('حسابك غير موثّق بعد.', 'Your account is not verified yet.')}</strong> ${t('سيتواصل معك فريق سكن للتحقق. الإعلانات الموثّقة تظهر أولاً.', 'The Sakan team will contact you to verify it. Verified listings show first.')}</div></div>` : ''}
    ${!p.phone ? html`<div class="alert alert-warn mb-2">${icon('phone')}<div>${t('أضف رقم هاتفك من', 'Add your phone number in')} <a href="#/profile">${t('حسابي', 'My account')}</a> ${t('ليتمكّن الطلاب من التواصل معك بعد القبول.', 'so students can reach you after you accept.')}</div></div>` : ''}
    <div class="grid grid-stats stats-5">
      <a class="stat ${stats.requests_open ? 'highlight' : ''}" href="#/owner/bookings">${icon('inbox', 'stat-icon')}<div class="label">${t('طلبات بانتظار ردّك', 'Waiting for you')}</div><div class="value">${stats.requests_open}</div></a>
      <a class="stat" href="#/owner/bookings?tab=upcoming">${icon('calendar', 'stat-icon')}<div class="label">${t('إقامات قادمة', 'Upcoming stays')}</div><div class="value">${stats.upcoming_stays}</div></a>
      <a class="stat" href="#/owner/listings">${icon('building', 'stat-icon')}<div class="label">${t('إعلانات منشورة', 'Live listings')}</div><div class="value">${stats.listings_published}</div>${stats.listings_pending ? html`<div class="tiny">${stats.listings_pending} ${t('قيد المراجعة', 'in review')}</div>` : ''}</a>
      <div class="stat">${icon('chart', 'stat-icon')}<div class="label">${t('دخل هذا الشهر', 'Earned this month')}</div><div class="value">${money(stats.earnings_month)}</div></div>
      <div class="stat warn">${icon('coins', 'stat-icon')}<div class="label">${t('عمولة مستحقة لسكن', 'Commission due')}</div><div class="value">${money(stats.commission_due)}</div></div>
    </div>

    <section class="section">
      <div class="section-title"><h2>${t('طلبات الحجز الجديدة', 'New booking requests')}</h2><a href="#/owner/bookings">${t('كل الحجوزات', 'All bookings')}</a></div>
      ${requests.length ? html`<div class="list">${requests.map(requestCard)}</div>`
        : html`<div class="card card-flat muted">${t('لا توجد طلبات جديدة حالياً. سنعلمك فور وصول طلب.', 'No new requests right now. We will let you know as soon as one arrives.')}</div>`}
    </section>

    ${attention.length ? html`
      <section class="section">
        <div class="section-title"><h2>${t('إعلانات تحتاج إجراءً منك', 'Listings that need you')}</h2></div>
        <div class="list">${attention.map((l) => html`
          <a class="list-item row-between" href="#/owner/listings/${l.id}/edit" style="text-decoration:none;color:inherit">
            <span><strong>${listingTitle(l)}</strong><br><span class="muted">${l.status === 'rejected' ? t('مرفوض – عدّله وأعد إرساله', 'Rejected – edit and resubmit') : t('مسودة – أكمل البيانات وأرسله للمراجعة', 'Draft – finish it and send for review')}</span></span>
            ${icon('chevronLeft')}
          </a>`)}</div>
      </section>` : ''}

    ${!listings.length ? html`<section class="section">${empty({ title: t('لم تضف أي سكن بعد', 'No places yet'), body: t('أضف أول إعلان: الصور، السعر، والمرافق. يراجعه فريقنا ثم يُنشر.', 'Add your first listing: photos, price and amenities. Our team reviews it, then it goes live.'), iconName: 'building', action: html`<a class="btn btn-primary" href="#/owner/listings/new">${t('إضافة سكن', 'Add a place')}</a>` })}</section>` : ''}
  `);
  draw();
  bindRequestActions(body);
}
