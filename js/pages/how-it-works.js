import { html, render } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { getSettings } from '../services/meta.js';
import { config } from '../config.js';

export default async function how({ el }) {
  const s = await getSettings();
  render(el, html`
    <div class="page-head"><div><h1>كيف يعمل سكن؟</h1><p>سكن طلابي مرن: ادفع فقط على الليالي التي تحتاجها.</p></div></div>
    <div class="grid grid-2">
      <section class="card">
        <h2>${icon('user')} للطلاب</h2>
        <ol class="steps">
          <li><div><strong>ابحث</strong>اختر جامعتك وتواريخ دوامك، وصفِّ حسب السعر ونوع السكن.</div></li>
          <li><div><strong>أرسل طلب حجز</strong>بدون دفع. يرد المالك خلال ${s.request_ttl_hours} ساعة.</div></li>
          <li><div><strong>تواصل بعد القبول</strong>يظهر رقم المالك ويمكنك مراسلته عبر واتساب لترتيب الوصول.</div></li>
          <li><div><strong>ادفع عند الوصول وقيّم</strong>تدفع للمالك مباشرة، وبعد المغادرة تقيّم إقامتك.</div></li>
        </ol>
      </section>
      <section class="card">
        <h2>${icon('key')} للمالكين</h2>
        <ol class="steps">
          <li><div><strong>أنشئ حساب مالك</strong>مجاناً، وأضف سكنك بالصور والسعر.</div></li>
          <li><div><strong>المراجعة</strong>يراجع فريق سكن كل إعلان قبل نشره لضمان الجودة والأمان.</div></li>
          <li><div><strong>استقبل الطلبات</strong>اقبل أو ارفض كل طلب، وأغلق الأيام غير المتاحة من التقويم.</div></li>
          <li><div><strong>العمولة</strong>${Math.round(s.commission_rate * 100)}% فقط عن كل حجز مكتمل، تُدفع شهرياً.</div></li>
        </ol>
      </section>
    </div>
    <section class="section card faq" id="terms">
      <h2>أسئلة شائعة وشروط الاستخدام</h2>
      <details><summary>هل أدفع شيئاً عند إرسال الطلب؟</summary><p>لا. الدفع يتم مباشرة للمالك عند الوصول، ولا يطلب سكن أي دفعة مسبقة. لا تحوّل أموالاً قبل قبول الحجز في التطبيق.</p></details>
      <details><summary>لماذا لا يظهر رقم المالك قبل القبول؟</summary><p>لحماية خصوصية الطرفين، وحتى تبقى كل الحجوزات موثّقة في التطبيق في حال حدوث أي مشكلة.</p></details>
      <details><summary>هل يمكنني الإلغاء؟</summary><p>نعم، يمكن للطالب إلغاء الطلب في أي وقت قبل القبول، وإلغاء الحجز المؤكد قبل يوم الوصول. يُبلَّغ الطرف الآخر فوراً.</p></details>
      <details><summary>ماذا يعني "مالك موثّق"؟</summary><p>تحقّق فريق سكن من هوية المالك ومن وجود السكن على أرض الواقع.</p></details>
      <details><summary>الخصوصية</summary><p>نخزّن اسمك ورقمك وبريدك وبيانات حجوزاتك لتشغيل الخدمة فقط. لا نبيع بياناتك. رقم هاتفك يظهر فقط للطرف الآخر في حجز مقبول. يمكنك طلب حذف حسابك بمراسلتنا على <a href="mailto:${config.supportEmail}" dir="ltr">${config.supportEmail}</a>.</p></details>
      <details><summary>شروط الاستخدام</summary><p>سكن منصة وسيطة تربط الطلاب بالمالكين. المالك مسؤول عن دقة إعلانه وسلامة السكن، والطالب مسؤول عن الالتزام بقواعد السكن. يحق لسكن إيقاف أي إعلان أو حساب يخالف هذه الشروط أو يقدّم معلومات مضللة.</p></details>
      <details><summary>كيف أتواصل مع فريق سكن؟</summary><p>راسلنا على <a href="mailto:${config.supportEmail}" dir="ltr">${config.supportEmail}</a> لأي سؤال أو مشكلة في حجز أو إعلان.</p></details>
    </section>`);
}
