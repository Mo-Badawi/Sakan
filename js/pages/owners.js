import { html, render } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { getSettings } from '../services/meta.js';
import { session } from '../lib/session.js';

export default async function owners({ el }) {
  const s = await getSettings();
  const cta = session.is('owner') ? html`<a class="btn btn-accent btn-lg" href="#/owner/listings/new">أضف سكنك الآن</a>`
    : session.signedIn ? html`<a class="btn btn-accent btn-lg" href="#/profile">حوّل حسابك إلى مالك</a>`
      : html`<a class="btn btn-accent btn-lg" href="#/signup?role=owner">سجّل كمالك مجاناً</a>`;
  render(el, html`
    <section class="hero">
      <h1>اربح من الأيام الفارغة في سكنك</h1>
      <p>آلاف الطلاب يداومون يومين أو ثلاثة في الأسبوع ويبحثون عن سكن مرن. اعرض غرفتك أو شقتك على سكن.</p>
      ${cta}
    </section>
    <div class="grid grid-stats">
      <div class="stat"><div class="label">رسوم التسجيل</div><div class="value">مجاناً</div></div>
      <div class="stat"><div class="label">العمولة</div><div class="value">${Math.round(s.commission_rate * 100)}%</div><div class="tiny">فقط عن الحجوزات المكتملة</div></div>
      <div class="stat"><div class="label">أنت تقرر</div><div class="value">قبول/رفض</div><div class="tiny">لكل طلب حجز</div></div>
    </div>
    <section class="section grid grid-2">
      <div class="card"><h3>${icon('shield')} طلاب حقيقيون</h3><p class="muted mb-0">كل طالب يسجّل باسمه ورقمه، وترى رسالته قبل أن تقبل.</p></div>
      <div class="card"><h3>${icon('calendar')} تقويم بسيط</h3><p class="muted mb-0">أغلق الأيام التي لا تريد التأجير فيها، ولن تصلك طلبات عليها.</p></div>
      <div class="card"><h3>${icon('coins')} بدون دفع مسبق</h3><p class="muted mb-0">يدفع لك الطالب مباشرة عند الوصول. تدفع العمولة شهرياً عن الحجوزات المكتملة فقط.</p></div>
      <div class="card"><h3>${icon('users')} نساعدك في البداية</h3><p class="muted mb-0">لا تعرف كيف تضيف إعلاناً؟ فريق سكن يزورك، يصوّر السكن، ويضيف الإعلان عنك.</p></div>
    </section>`);
}
