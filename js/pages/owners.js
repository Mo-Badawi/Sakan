import { html, render } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { getSettings } from '../services/meta.js';
import { session } from '../lib/session.js';
import { t } from '../lib/i18n.js';

export default async function owners({ el }) {
  const s = await getSettings();
  const cta = session.is('owner') ? html`<a class="btn btn-accent btn-lg" href="#/owner/listings/new">${t('أضف سكنك الآن', 'Add your place now')}</a>`
    : session.signedIn ? html`<a class="btn btn-accent btn-lg" href="#/profile">${t('حوّل حسابك إلى مالك', 'Switch to an owner account')}</a>`
      : html`<a class="btn btn-accent btn-lg" href="#/signup?role=owner">${t('سجّل كمالك مجاناً', 'Sign up as an owner – free')}</a>`;
  render(el, html`
    <section class="hero">
      <h1>${t('اربح من الأيام الفارغة في سكنك', 'Earn from the empty days in your place')}</h1>
      <p>${t('آلاف الطلاب يداومون يومين أو ثلاثة في الأسبوع ويبحثون عن سكن مرن. اعرض غرفتك أو شقتك على سكن.', 'Thousands of students are on campus two or three days a week and need flexible housing. List your room or apartment on Sakan.')}</p>
      ${cta}
    </section>
    <div class="perks">
      <div class="perk">${icon('sparkle', 'perk-icon')}<div class="label">${t('رسوم التسجيل', 'Sign-up fee')}</div>
        <div class="value">${t('مجاناً', 'Free')}</div><div class="tiny">${t('بدون أي اشتراك', 'no subscription')}</div></div>
      <div class="perk">${icon('coins', 'perk-icon')}<div class="label">${t('العمولة', 'Commission')}</div>
        <div class="value" dir="ltr">${Math.round(s.commission_rate * 100)}%</div><div class="tiny">${t('فقط عن الحجوزات المكتملة', 'only on completed stays')}</div></div>
      <div class="perk">${icon('check', 'perk-icon')}<div class="label">${t('أنت تقرر', 'You decide')}</div>
        <div class="value">${t('قبول أو رفض', 'Accept or decline')}</div><div class="tiny">${t('لكل طلب حجز', 'every booking request')}</div></div>
    </div>
    <section class="section grid features-2x2">
      <div class="card"><h3>${icon('shield')} ${t('طلاب حقيقيون', 'Real students')}</h3><p class="muted mb-0">${t('كل طالب يسجّل باسمه ورقمه، وترى رسالته قبل أن تقبل.', 'Every student signs up with their name and number, and you read their message before you accept.')}</p></div>
      <div class="card"><h3>${icon('calendar')} ${t('تقويم بسيط', 'A simple calendar')}</h3><p class="muted mb-0">${t('أغلق الأيام التي لا تريد التأجير فيها، ولن تصلك طلبات عليها.', 'Close the days you do not want to rent, and no requests will come for them.')}</p></div>
      <div class="card"><h3>${icon('coins')} ${t('بدون دفع مسبق', 'No upfront payment')}</h3><p class="muted mb-0">${t('يدفع لك الطالب مباشرة عند الوصول. تدفع العمولة شهرياً عن الحجوزات المكتملة فقط.', 'The student pays you directly on arrival. You pay the commission monthly, only for completed stays.')}</p></div>
      <div class="card"><h3>${icon('users')} ${t('نساعدك في البداية', 'We help you start')}</h3><p class="muted mb-0">${t('لا تعرف كيف تضيف إعلاناً؟ فريق سكن يزورك، يصوّر السكن، ويضيف الإعلان عنك.', 'Not sure how to add a listing? The Sakan team visits, photographs your place and adds the listing for you.')}</p></div>
    </section>`);
}
