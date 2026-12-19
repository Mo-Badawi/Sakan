import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, errorState, empty } from '../../ui/common.js';
import { ownerStats, forOwner } from '../../services/bookings.js';
import { getMyListings } from '../../services/listings.js';
import { session } from '../../lib/session.js';
import { errorMessage } from '../../lib/errors.js';
import { money, firstName } from '../../lib/format.js';
import { requestCard, bindRequestActions } from './bookings.js';

export default async function dashboard({ el }) {
  const p = session.profile;
  render(el, html`
    <div class="page-head">
      <div><h1>أهلاً ${firstName(p.full_name)}</h1><p>هذه لوحة التحكم الخاصة بسكنك.</p></div>
      <a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} إضافة سكن</a>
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
    ${!p.verified ? html`<div class="alert alert-info mb-2">${icon('shield')}<div><strong>حسابك غير موثّق بعد.</strong> سيتواصل معك فريق سكن للتحقق. الإعلانات الموثّقة تظهر أولاً.</div></div>` : ''}
    ${!p.phone ? html`<div class="alert alert-warn mb-2">${icon('phone')}<div>أضف رقم هاتفك من <a href="#/profile">حسابي</a> ليتمكّن الطلاب من التواصل معك بعد القبول.</div></div>` : ''}
    <div class="grid grid-stats">
      <a class="stat ${stats.requests_open ? 'highlight' : ''}" href="#/owner/bookings"><div class="label">طلبات بانتظار ردّك</div><div class="value">${stats.requests_open}</div></a>
      <a class="stat" href="#/owner/bookings?tab=upcoming"><div class="label">إقامات قادمة</div><div class="value">${stats.upcoming_stays}</div></a>
      <a class="stat" href="#/owner/listings"><div class="label">إعلانات منشورة</div><div class="value">${stats.listings_published}</div>${stats.listings_pending ? html`<div class="tiny">${stats.listings_pending} قيد المراجعة</div>` : ''}</a>
      <div class="stat"><div class="label">دخل هذا الشهر</div><div class="value">${money(stats.earnings_month)}</div></div>
      <div class="stat warn"><div class="label">عمولة مستحقة لسكن</div><div class="value">${money(stats.commission_due)}</div></div>
    </div>

    <section class="section">
      <div class="section-title"><h2>طلبات الحجز الجديدة</h2><a href="#/owner/bookings">كل الحجوزات</a></div>
      ${requests.length ? html`<div class="list">${requests.map(requestCard)}</div>`
        : html`<div class="card card-flat muted">لا توجد طلبات جديدة حالياً.</div>`}
    </section>

    ${attention.length ? html`
      <section class="section">
        <div class="section-title"><h2>إعلانات تحتاج إجراءً منك</h2></div>
        <div class="list">${attention.map((l) => html`
          <a class="list-item row-between" href="#/owner/listings/${l.id}/edit" style="text-decoration:none;color:inherit">
            <span><strong>${l.title}</strong><br><span class="muted">${l.status === 'rejected' ? 'مرفوض – عدّله وأعد إرساله' : 'مسودة – أكمل البيانات وأرسله للمراجعة'}</span></span>
            ${icon('chevronLeft')}
          </a>`)}</div>
      </section>` : ''}

    ${!listings.length ? html`<section class="section">${empty({ title: 'لم تضف أي سكن بعد', body: 'أضف أول إعلان: الصور، السعر، والمرافق. يراجعه فريقنا ثم يُنشر.', iconName: 'building', action: html`<a class="btn btn-primary" href="#/owner/listings/new">إضافة سكن</a>` })}</section>` : ''}
  `);
  draw();
  bindRequestActions(body);
}
