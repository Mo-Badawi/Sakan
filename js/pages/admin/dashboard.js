import { html, render, $ } from '../../lib/html.js';
import { icon } from '../../ui/icons.js';
import { spinner, errorState } from '../../ui/common.js';
import { stats } from '../../services/admin.js';
import { errorMessage } from '../../lib/errors.js';
import { money } from '../../lib/format.js';
import { t } from '../../lib/i18n.js';

export default async function adminDashboard({ el }) {
  render(el, html`
    <div class="page-head"><div><h1>${t('لوحة الإدارة', 'Admin dashboard')}</h1><p>${t('نظرة عامة على المنصة.', 'Platform overview.')}</p></div>
      <div class="row"><a class="btn btn-secondary" href="#/admin/settings">${icon('settings')} ${t('الإعدادات', 'Settings')}</a>
        <a class="btn btn-primary" href="#/owner/listings/new">${icon('plus')} ${t('إعلان لمالك', 'Listing for an owner')}</a></div></div>
    <div id="body">${spinner()}</div>`);
  let s;
  try { s = await stats(); } catch (err) { return render($('#body', el), errorState(errorMessage(err))); }
  render($('#body', el), html`
    <div class="grid grid-stats stats-10">
      <a class="stat ${s.listings_pending ? 'highlight' : ''}" href="#/admin/listings">${icon('clock', 'stat-icon')}<div class="label">${t('إعلانات بانتظار المراجعة', 'Listings to review')}</div><div class="value">${s.listings_pending}</div></a>
      <a class="stat ${s.owners_unverified ? 'warn' : ''}" href="#/admin/users?filter=unverified">${icon('shield', 'stat-icon')}<div class="label">${t('مالكون غير موثّقين', 'Unverified owners')}</div><div class="value">${s.owners_unverified}</div></a>
      <a class="stat" href="#/admin/listings?status=published">${icon('building', 'stat-icon')}<div class="label">${t('إعلانات منشورة', 'Live listings')}</div><div class="value">${s.listings_published}</div></a>
      <a class="stat" href="#/admin/users">${icon('users', 'stat-icon')}<div class="label">${t('الطلاب / المالكون', 'Students / owners')}</div><div class="value">${s.students} / ${s.owners}</div></a>
      <a class="stat" href="#/admin/bookings?status=requested">${icon('inbox', 'stat-icon')}<div class="label">${t('طلبات مفتوحة', 'Open requests')}</div><div class="value">${s.bookings_open}</div></a>
      <a class="stat" href="#/admin/bookings?status=accepted">${icon('calendar', 'stat-icon')}<div class="label">${t('إقامات قادمة', 'Upcoming stays')}</div><div class="value">${s.bookings_upcoming}</div></a>
      <a class="stat" href="#/admin/bookings?status=completed">${icon('check', 'stat-icon')}<div class="label">${t('حجوزات مكتملة', 'Completed stays')}</div><div class="value">${s.bookings_completed}</div></a>
      <div class="stat">${icon('chart', 'stat-icon')}<div class="label">${t('قيمة الحجوزات المكتملة', 'Completed booking value')}</div><div class="value">${money(s.gmv)}</div></div>
      <a class="stat" href="#/admin/commissions">${icon('coins', 'stat-icon')}<div class="label">${t('العمولة المكتسبة', 'Commission earned')}</div><div class="value">${money(s.commission_earned)}</div></a>
      <a class="stat warn" href="#/admin/commissions">${icon('alert', 'stat-icon')}<div class="label">${t('عمولة لم تُحصَّل', 'Commission uncollected')}</div><div class="value">${money(s.commission_unsettled)}</div></a>
    </div>
    <section class="section card card-flat">
      <h3>${icon('info')} ${t('روتين المشرف اليومي', 'Daily admin routine')}</h3>
      <ol class="steps">
        <li><div><strong>${t('راجع الإعلانات الجديدة', 'Review new listings')}</strong>${t('تحقّق من الصور والسعر والوصف، ثم انشر أو ارفض مع ذكر السبب.', 'Check the photos, price and description, then publish or reject with a reason.')}</div></li>
        <li><div><strong>${t('وثّق المالكين الجدد', 'Verify new owners')}</strong>${t('اتصل بالمالك، تحقّق من الهوية ومن وجود السكن، ثم فعّل "موثّق".', 'Call the owner, check their identity and that the place exists, then turn on "verified".')}</div></li>
        <li><div><strong>${t('تابع الطلبات المفتوحة', 'Follow up open requests')}</strong>${t('ذكّر المالكين الذين لم يردّوا قبل انتهاء المهلة.', 'Remind owners who have not replied before the deadline.')}</div></li>
        <li><div><strong>${t('حصّل العمولات شهرياً', 'Collect commissions monthly')}</strong>${t('من صفحة العمولات، ثم سجّلها كمحصّلة.', 'From the commissions page, then mark them collected.')}</div></li>
      </ol>
    </section>`);
}
