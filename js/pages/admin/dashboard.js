import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, errorState } from '../../ui/common.js';
import { stats } from '../../services/admin.js';
import { errorMessage } from '../../lib/errors.js';
import { money } from '../../lib/format.js';

export default async function adminDashboard({ el }) {
  render(el, html`
    <div class="page-head"><div><h1>لوحة الإدارة</h1><p>نظرة عامة على المنصة.</p></div>
      <div class="row"><a class="btn btn-secondary" href="#/admin/settings">${icon('settings')} الإعدادات</a>
        <a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} إعلان لمالك</a></div></div>
    <div id="body">${spinner()}</div>`);
  let s;
  try { s = await stats(); } catch (err) { return render($('#body', el), errorState(errorMessage(err))); }
  render($('#body', el), html`
    <div class="grid grid-stats">
      <a class="stat ${s.listings_pending ? 'highlight' : ''}" href="#/admin/listings"><div class="label">إعلانات بانتظار المراجعة</div><div class="value">${s.listings_pending}</div></a>
      <a class="stat ${s.owners_unverified ? 'warn' : ''}" href="#/admin/users?filter=unverified"><div class="label">مالكون غير موثّقين</div><div class="value">${s.owners_unverified}</div></a>
      <a class="stat" href="#/admin/listings?status=published"><div class="label">إعلانات منشورة</div><div class="value">${s.listings_published}</div></a>
      <a class="stat" href="#/admin/users"><div class="label">الطلاب / المالكون</div><div class="value">${s.students} / ${s.owners}</div></a>
      <a class="stat" href="#/admin/bookings?status=requested"><div class="label">طلبات مفتوحة</div><div class="value">${s.bookings_open}</div></a>
      <a class="stat" href="#/admin/bookings?status=accepted"><div class="label">إقامات قادمة</div><div class="value">${s.bookings_upcoming}</div></a>
      <a class="stat" href="#/admin/bookings?status=completed"><div class="label">حجوزات مكتملة</div><div class="value">${s.bookings_completed}</div></a>
      <div class="stat"><div class="label">قيمة الحجوزات المكتملة</div><div class="value">${money(s.gmv)}</div></div>
      <a class="stat" href="#/admin/commissions"><div class="label">العمولة المكتسبة</div><div class="value">${money(s.commission_earned)}</div></a>
      <a class="stat warn" href="#/admin/commissions"><div class="label">عمولة لم تُحصَّل</div><div class="value">${money(s.commission_unsettled)}</div></a>
    </div>
    <section class="section card card-flat">
      <h3>${icon('info')} روتين المشرف اليومي</h3>
      <ol class="steps">
        <li><div><strong>راجع الإعلانات الجديدة</strong>تحقّق من الصور والسعر والوصف، ثم انشر أو ارفض مع ذكر السبب.</div></li>
        <li><div><strong>وثّق المالكين الجدد</strong>اتصل بالمالك، تحقّق من الهوية ومن وجود السكن، ثم فعّل "موثّق".</div></li>
        <li><div><strong>تابع الطلبات المفتوحة</strong>ذكّر المالكين الذين لم يردّوا قبل انتهاء المهلة.</div></li>
        <li><div><strong>حصّل العمولات شهرياً</strong>من صفحة العمولات، ثم سجّلها كمحصّلة.</div></li>
      </ol>
    </section>`);
}
