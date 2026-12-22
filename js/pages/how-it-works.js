import { html, render } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { getSettings } from '../services/meta.js';
import { config } from '../config.js';
import { t } from '../lib/i18n.js';

export default async function how({ el }) {
  const s = await getSettings();
  render(el, html`
    <div class="page-head"><div><h1>${t('كيف يعمل سكن؟', 'How Sakan works')}</h1><p>${t('سكن طلابي مرن: ادفع فقط على الليالي التي تحتاجها.', 'Flexible student housing: pay only for the nights you need.')}</p></div></div>
    <div class="grid grid-2">
      <section class="card">
        <h2>${icon('user')} ${t('للطلاب', 'For students')}</h2>
        <ol class="steps">
          <li><div><strong>${t('ابحث', 'Search')}</strong>${t('اختر جامعتك وتواريخ دوامك، وصفِّ حسب السعر ونوع السكن.', 'Choose your university and campus days, and filter by price and type.')}</div></li>
          <li><div><strong>${t('أرسل طلب حجز', 'Send a booking request')}</strong>${t('بدون دفع. يرد المالك خلال ', 'No payment. The owner replies within ')}${s.request_ttl_hours}${t(' ساعة.', ' hours.')}</div></li>
          <li><div><strong>${t('تواصل بعد القبول', 'Talk after acceptance')}</strong>${t('يظهر رقم المالك ويمكنك مراسلته عبر واتساب لترتيب الوصول.', 'You see the owner\'s number and can message them on WhatsApp to arrange arrival.')}</div></li>
          <li><div><strong>${t('ادفع عند الوصول وقيّم', 'Pay on arrival and review')}</strong>${t('تدفع للمالك مباشرة، وبعد المغادرة تقيّم إقامتك.', 'You pay the owner directly, and rate your stay after you leave.')}</div></li>
        </ol>
      </section>
      <section class="card">
        <h2>${icon('key')} ${t('للمالكين', 'For owners')}</h2>
        <ol class="steps">
          <li><div><strong>${t('أنشئ حساب مالك', 'Create an owner account')}</strong>${t('مجاناً، وأضف سكنك بالصور والسعر.', 'It is free; add your place with photos and a price.')}</div></li>
          <li><div><strong>${t('المراجعة', 'Review')}</strong>${t('يراجع فريق سكن كل إعلان قبل نشره لضمان الجودة والأمان.', 'The Sakan team reviews every listing before it goes live, for quality and safety.')}</div></li>
          <li><div><strong>${t('استقبل الطلبات', 'Get requests')}</strong>${t('اقبل أو ارفض كل طلب، وأغلق الأيام غير المتاحة من التقويم.', 'Accept or decline each request, and close unavailable days in the calendar.')}</div></li>
          <li><div><strong>${t('العمولة', 'Commission')}</strong>${Math.round(s.commission_rate * 100)}${t('% فقط عن كل حجز مكتمل، تُدفع شهرياً.', '% only on each completed stay, paid monthly.')}</div></li>
        </ol>
      </section>
    </div>
    <section class="section card faq" id="terms">
      <h2>${t('أسئلة شائعة وشروط الاستخدام', 'FAQ and terms of use')}</h2>
      <details><summary>${t('هل أدفع شيئاً عند إرسال الطلب؟', 'Do I pay anything when I send a request?')}</summary><p>${t('لا. الدفع يتم مباشرة للمالك عند الوصول، ولا يطلب سكن أي دفعة مسبقة. لا تحوّل أموالاً قبل قبول الحجز في التطبيق.', 'No. You pay the owner directly on arrival, and Sakan never asks for a deposit. Do not transfer money before the booking is accepted in the app.')}</p></details>
      <details><summary>${t('لماذا لا يظهر رقم المالك قبل القبول؟', 'Why can\'t I see the owner\'s number before acceptance?')}</summary><p>${t('لحماية خصوصية الطرفين، وحتى تبقى كل الحجوزات موثّقة في التطبيق في حال حدوث أي مشكلة.', 'To protect both sides\' privacy, and so every booking is on record in the app if anything goes wrong.')}</p></details>
      <details><summary>${t('هل يمكنني الإلغاء؟', 'Can I cancel?')}</summary><p>${t('نعم، يمكن للطالب إلغاء الطلب في أي وقت قبل القبول، وإلغاء الحجز المؤكد قبل يوم الوصول. يُبلَّغ الطرف الآخر فوراً.', 'Yes. A student can cancel a request any time before acceptance, and a confirmed booking before the arrival day. The other side is notified right away.')}</p></details>
      <details><summary>${t('ماذا يعني "مالك موثّق"؟', 'What does "verified owner" mean?')}</summary><p>${t('تحقّق فريق سكن من هوية المالك ومن وجود السكن على أرض الواقع.', 'The Sakan team checked the owner\'s identity and that the place really exists.')}</p></details>
      <details><summary>${t('الخصوصية', 'Privacy')}</summary><p>${t('نخزّن اسمك ورقمك وبريدك وبيانات حجوزاتك لتشغيل الخدمة فقط. لا نبيع بياناتك. رقم هاتفك يظهر فقط للطرف الآخر في حجز مقبول. يمكنك طلب حذف حسابك بمراسلتنا على ', 'We store your name, number, email and booking details only to run the service. We never sell your data. Your phone number is shown only to the other side of an accepted booking. You can ask us to delete your account by writing to ')}<a href="mailto:${config.supportEmail}" dir="ltr">${config.supportEmail}</a>.</p></details>
      <details><summary>${t('شروط الاستخدام', 'Terms of use')}</summary><p>${t('سكن منصة وسيطة تربط الطلاب بالمالكين. المالك مسؤول عن دقة إعلانه وسلامة السكن، والطالب مسؤول عن الالتزام بقواعد السكن. يحق لسكن إيقاف أي إعلان أو حساب يخالف هذه الشروط أو يقدّم معلومات مضللة.', 'Sakan is a marketplace that connects students with owners. Owners are responsible for accurate listings and safe housing; students are responsible for following house rules. Sakan may suspend any listing or account that breaks these terms or gives misleading information.')}</p></details>
      <details><summary>${t('كيف أتواصل مع فريق سكن؟', 'How do I contact the Sakan team?')}</summary><p>${t('راسلنا على ', 'Write to us at ')}<a href="mailto:${config.supportEmail}" dir="ltr">${config.supportEmail}</a>${t(' لأي سؤال أو مشكلة في حجز أو إعلان.', ' with any question or problem about a booking or listing.')}</p></details>
    </section>`);
}
