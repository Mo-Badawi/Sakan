import { html, render, $, formData, busy } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { signUp } from '../services/auth.js';
import { getUniversities } from '../services/meta.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';

export const PHONE_RE = /^\+?[0-9]{9,15}$/;
export const cleanPhone = (v) => String(v || '').replace(/[^0-9+]/g, '');

export default async function signup({ el, query }) {
  const universities = await getUniversities();
  const role = query.role === 'owner' ? 'owner' : 'student';
  const next = query.next ? `?next=${encodeURIComponent(query.next)}` : '';

  render(el, html`
    <div class="card auth-card">
      <h1>إنشاء حساب</h1>
      <p class="muted">التسجيل مجاني ويستغرق دقيقة.</p>
      <form class="form" id="signup-form" novalidate>
        <div id="form-error"></div>
        <fieldset class="field" style="border:0;padding:0;margin:0">
          <legend class="label mb-1">نوع الحساب</legend>
          <div class="choice-cards">
            <label class="choice-card">
              <input type="radio" name="role" value="student" ${role === 'student' ? 'checked' : ''}>
              ${icon('user')}<strong>أنا طالب/ة</strong><span>أبحث عن سكن قرب الجامعة</span>
            </label>
            <label class="choice-card">
              <input type="radio" name="role" value="owner" ${role === 'owner' ? 'checked' : ''}>
              ${icon('key')}<strong>أنا مالك سكن</strong><span>أريد عرض غرفة أو شقة</span>
            </label>
          </div>
        </fieldset>
        <div class="field">
          <label for="full_name">الاسم الكامل</label>
          <input id="full_name" name="full_name" class="input" autocomplete="name" required maxlength="80">
        </div>
        <div class="field">
          <label for="phone">رقم الجوال (واتساب)</label>
          <input id="phone" name="phone" type="tel" class="input" autocomplete="tel" inputmode="tel" required dir="ltr" placeholder="0599 123 456">
          <span class="hint">لا يظهر رقمك لأحد إلا بعد قبول الحجز.</span>
        </div>
        <div class="field">
          <label for="university_id" id="uni-label">${role === 'owner' ? 'أقرب جامعة لسكنك' : 'جامعتك'}</label>
          <select id="university_id" name="university_id" class="select">
            <option value="">اختر…</option>
            ${universities.map((u) => html`<option value="${u.id}">${u.name_ar}</option>`)}
          </select>
        </div>
        <div class="field">
          <label for="email">البريد الإلكتروني</label>
          <input id="email" name="email" type="email" class="input" autocomplete="email" required dir="ltr">
        </div>
        <div class="field">
          <label for="password">كلمة المرور</label>
          <input id="password" name="password" type="password" class="input" autocomplete="new-password" minlength="8" required dir="ltr">
          <span class="hint">8 أحرف على الأقل.</span>
        </div>
        <label class="check"><input type="checkbox" name="terms" value="1" required> أوافق على <a href="#/how-it-works" target="_blank" rel="noopener">شروط الاستخدام وسياسة الخصوصية</a></label>
        <button class="btn btn-primary btn-lg btn-block" type="submit">إنشاء الحساب</button>
        <p class="text-center mb-0">لديك حساب؟ <a href="#/login${next}">سجّل الدخول</a></p>
      </form>
    </div>`);

  const form = $('#signup-form', el);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'role') $('#uni-label', el).textContent = e.target.value === 'owner' ? 'أقرب جامعة لسكنك' : 'جامعتك';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(form);
    const err = $('#form-error', el);
    const phone = cleanPhone(d.phone);
    const problems = [];
    if (!d.full_name || d.full_name.length < 3) problems.push('أدخل اسمك الكامل.');
    if (!PHONE_RE.test(phone)) problems.push('أدخل رقم جوال صحيحاً.');
    if (!/^\S+@\S+\.\S+$/.test(d.email || '')) problems.push('أدخل بريداً إلكترونياً صحيحاً.');
    if ((d.password || '').length < 8) problems.push('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
    if (!d.terms) problems.push('يجب الموافقة على شروط الاستخدام.');
    if (problems.length) return render(err, errorState(html`${problems.map((p) => html`<div>${p}</div>`)}`));

    await busy(e.submitter, async () => {
      try {
        const { needsConfirmation } = await signUp({ ...d, phone, university_id: d.university_id ? Number(d.university_id) : null });
        if (needsConfirmation) {
          render(el, html`
            <div class="card auth-card text-center">
              ${icon('inbox', 'icon-lg')}
              <h1>تحقّق من بريدك</h1>
              <p>أرسلنا رابط تفعيل إلى <strong dir="ltr">${d.email}</strong>. افتح الرابط لإكمال التسجيل.</p>
              <a class="btn btn-secondary" href="#/login">العودة لتسجيل الدخول</a>
            </div>`);
        }
        // Otherwise the SIGNED_IN event takes the user to their home screen.
      } catch (ex) {
        render(err, errorState(errorMessage(ex)));
      }
    });
  });
}
