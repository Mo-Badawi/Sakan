import { html, render, $, formData, busy } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { signUp } from '../services/auth.js';
import { getUniversities } from '../services/meta.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';
import { uniName } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { mountGoogle } from '../ui/google.js';

export const PHONE_RE = /^\+?[0-9]{9,15}$/;
export const cleanPhone = (v) => String(v || '').replace(/[^0-9+]/g, '');

export default async function signup({ el, query }) {
  const universities = await getUniversities();
  const role = query.role === 'owner' ? 'owner' : 'student';
  const next = query.next ? `?next=${encodeURIComponent(query.next)}` : '';

  render(el, html`
    <div class="card auth-card">
      <h1>${t('إنشاء حساب', 'Create an account')}</h1>
      <p class="muted">${t('التسجيل مجاني ويستغرق دقيقة.', 'Signing up is free and takes a minute.')}</p>
      <form class="form" id="signup-form" novalidate>
        <div id="form-error"></div>
        <fieldset class="field" style="border:0;padding:0;margin:0">
          <legend class="label mb-1">${t('نوع الحساب', 'I am…')}</legend>
          <div class="choice-cards">
            <label class="choice-card">
              <input type="radio" name="role" value="student" ${role === 'student' ? 'checked' : ''}>
              ${icon('user')}<strong>${t('أنا طالب/ة', 'A student')}</strong><span>${t('أبحث عن سكن قرب الجامعة', 'Looking for a place near campus')}</span>
            </label>
            <label class="choice-card">
              <input type="radio" name="role" value="owner" ${role === 'owner' ? 'checked' : ''}>
              ${icon('key')}<strong>${t('أنا مالك سكن', 'A property owner')}</strong><span>${t('أريد عرض غرفة أو شقة', 'I want to list a room or apartment')}</span>
            </label>
          </div>
        </fieldset>
        <div id="google-slot"></div>
        <div class="field">
          <label for="full_name">${t('الاسم الكامل', 'Full name')}</label>
          <input id="full_name" name="full_name" class="input" autocomplete="name" required maxlength="80">
        </div>
        <div class="field">
          <label for="phone">${t('رقم الجوال (واتساب)', 'Mobile number (WhatsApp)')}</label>
          <input id="phone" name="phone" type="tel" class="input" autocomplete="tel" inputmode="tel" required dir="ltr" placeholder="0599 123 456">
          <span class="hint">${t('لا يظهر رقمك لأحد إلا بعد قبول الحجز.', 'Nobody sees your number until a booking is accepted.')}</span>
        </div>
        <div class="field">
          <label for="university_id" id="uni-label">${role === 'owner' ? t('أقرب جامعة لسكنك', 'Nearest university to your place') : t('جامعتك', 'Your university')}</label>
          <select id="university_id" name="university_id" class="select">
            <option value="">${t('اختر…', 'Choose…')}</option>
            ${universities.map((u) => html`<option value="${u.id}">${uniName(u)}</option>`)}
          </select>
        </div>
        <div class="field">
          <label for="email">${t('البريد الإلكتروني', 'Email')}</label>
          <input id="email" name="email" type="email" class="input" autocomplete="email" required dir="ltr">
        </div>
        <div class="field">
          <label for="password">${t('كلمة المرور', 'Password')}</label>
          <input id="password" name="password" type="password" class="input" autocomplete="new-password" minlength="8" required dir="ltr">
          <span class="hint">${t('8 أحرف على الأقل.', 'At least 8 characters.')}</span>
        </div>
        <label class="check"><input type="checkbox" name="terms" value="1" required> ${t('أوافق على ', 'I agree to the ')}<a href="#/how-it-works" target="_blank" rel="noopener">${t('شروط الاستخدام وسياسة الخصوصية', 'terms of use and privacy policy')}</a></label>
        <button class="btn btn-primary btn-lg btn-block" type="submit">${t('إنشاء الحساب', 'Create account')}</button>
        <p class="text-center mb-0">${t('لديك حساب؟ ', 'Have an account? ')}<a href="#/login${next}">${t('سجّل الدخول', 'Log in')}</a></p>
      </form>
    </div>`);

  const form = $('#signup-form', el);
  mountGoogle($('#google-slot', el), {
    signup: true, next: query.next || null, getRole: () => form.querySelector('[name=role]:checked')?.value || 'student',
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'role') $('#uni-label', el).textContent = e.target.value === 'owner' ? t('أقرب جامعة لسكنك', 'Nearest university to your place') : t('جامعتك', 'Your university');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(form);
    const err = $('#form-error', el);
    const phone = cleanPhone(d.phone);
    const problems = [];
    if (!d.full_name || d.full_name.length < 3) problems.push(t('أدخل اسمك الكامل.', 'Enter your full name.'));
    if (!PHONE_RE.test(phone)) problems.push(t('أدخل رقم جوال صحيحاً.', 'Enter a valid mobile number.'));
    if (!/^\S+@\S+\.\S+$/.test(d.email || '')) problems.push(t('أدخل بريداً إلكترونياً صحيحاً.', 'Enter a valid email address.'));
    if ((d.password || '').length < 8) problems.push(t('كلمة المرور يجب أن تكون 8 أحرف على الأقل.', 'Password must be at least 8 characters.'));
    if (!d.terms) problems.push(t('يجب الموافقة على شروط الاستخدام.', 'You need to accept the terms of use.'));
    if (problems.length) return render(err, errorState(html`${problems.map((p) => html`<div>${p}</div>`)}`));

    await busy(e.submitter, async () => {
      try {
        const { needsConfirmation } = await signUp({ ...d, phone, university_id: d.university_id ? Number(d.university_id) : null });
        if (needsConfirmation) {
          render(el, html`
            <div class="card auth-card text-center">
              ${icon('inbox', 'icon-lg')}
              <h1>${t('تحقّق من بريدك', 'Check your email')}</h1>
              <p>${t('أرسلنا رابط تفعيل إلى ', 'We sent an activation link to ')}<strong dir="ltr">${d.email}</strong>${t('. افتح الرابط لإكمال التسجيل.', '. Open it to finish signing up.')}</p>
              <a class="btn btn-secondary" href="#/login">${t('العودة لتسجيل الدخول', 'Back to log in')}</a>
            </div>`);
        }
        // Otherwise the SIGNED_IN event takes the user to their home screen.
      } catch (ex) {
        render(err, errorState(errorMessage(ex)));
      }
    });
  });
}
