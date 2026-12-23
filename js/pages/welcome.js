// "One more step" after signing up with Google: Google gives a name and email,
// but booking needs a mobile number, and owners choose their account type here.
import { html, render, $, formData, busy } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { errorState } from '../ui/common.js';
import { updateProfile, becomeOwner } from '../services/auth.js';
import { getUniversities } from '../services/meta.js';
import { session } from '../lib/session.js';
import { errorMessage } from '../lib/errors.js';
import { navigate } from '../lib/router.js';
import { homeFor } from '../ui/shell.js';
import { uniName } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { PHONE_RE, cleanPhone } from './signup.js';

const safeNext = (n) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : null);

export default async function welcome({ el, query }) {
  const p = session.profile;
  const universities = await getUniversities();
  const canChoose = p.role === 'student';
  const role = canChoose && query.role === 'owner' ? 'owner' : p.role;

  render(el, html`
    <div class="card auth-card">
      <h1>${t('خطوة أخيرة', 'One more step')}</h1>
      <p class="muted">${t('أكمل بياناتك لتتمكن من الحجز أو عرض سكنك.', 'Finish your details so you can book or list a place.')}</p>
      <form class="form" id="welcome-form" novalidate>
        <div id="form-error"></div>
        ${canChoose ? html`
          <fieldset class="field" style="border:0;padding:0;margin:0">
            <legend class="label mb-1">${t('نوع الحساب', 'I am…')}</legend>
            <div class="choice-cards">
              <label class="choice-card"><input type="radio" name="role" value="student" ${role === 'student' ? 'checked' : ''}>
                ${icon('user')}<strong>${t('أنا طالب/ة', 'A student')}</strong><span>${t('أبحث عن سكن قرب الجامعة', 'Looking for a place near campus')}</span></label>
              <label class="choice-card"><input type="radio" name="role" value="owner" ${role === 'owner' ? 'checked' : ''}>
                ${icon('key')}<strong>${t('أنا مالك سكن', 'A property owner')}</strong><span>${t('أريد عرض غرفة أو شقة', 'I want to list a room or apartment')}</span></label>
            </div>
          </fieldset>` : ''}
        <div class="field">
          <label for="full_name">${t('الاسم الكامل', 'Full name')}</label>
          <input id="full_name" name="full_name" class="input" autocomplete="name" required maxlength="80" value="${p.full_name || ''}">
        </div>
        <div class="field">
          <label for="phone">${t('رقم الجوال (واتساب)', 'Mobile number (WhatsApp)')}</label>
          <input id="phone" name="phone" type="tel" class="input" autocomplete="tel" inputmode="tel" required dir="ltr" placeholder="0599 123 456" value="${p.phone || ''}">
          <span class="hint">${t('لا يظهر رقمك لأحد إلا بعد قبول الحجز.', 'Nobody sees your number until a booking is accepted.')}</span>
        </div>
        <div class="field">
          <label for="university_id">${t('الجامعة (أو الأقرب لسكنك)', 'University (or the nearest to your place)')}</label>
          <select id="university_id" name="university_id" class="select">
            <option value="">${t('اختر…', 'Choose…')}</option>
            ${universities.map((u) => html`<option value="${u.id}" ${u.id === p.university_id ? 'selected' : ''}>${uniName(u)}</option>`)}
          </select>
        </div>
        <label class="check"><input type="checkbox" name="terms" value="1" required> ${t('أوافق على ', 'I agree to the ')}<a href="#/how-it-works" target="_blank" rel="noopener">${t('شروط الاستخدام وسياسة الخصوصية', 'terms of use and privacy policy')}</a></label>
        <button class="btn btn-primary btn-lg btn-block" type="submit">${t('متابعة', 'Continue')}</button>
      </form>
    </div>`);

  const form = $('#welcome-form', el);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(form);
    const phone = cleanPhone(d.phone);
    const problems = [];
    if (!d.full_name || d.full_name.trim().length < 3) problems.push(t('أدخل اسمك الكامل.', 'Enter your full name.'));
    if (!PHONE_RE.test(phone)) problems.push(t('أدخل رقم جوال صحيحاً.', 'Enter a valid mobile number.'));
    if (!d.terms) problems.push(t('يجب الموافقة على شروط الاستخدام.', 'You need to accept the terms of use.'));
    if (problems.length) return render($('#form-error', el), errorState(html`${problems.map((x) => html`<div>${x}</div>`)}`));
    await busy(e.submitter, async () => {
      try {
        await updateProfile(p.id, { full_name: d.full_name.trim(), phone, university_id: d.university_id ? Number(d.university_id) : null });
        if (canChoose && d.role === 'owner') await becomeOwner(p.id);
        navigate(safeNext(query.next) || homeFor(session.role));
      } catch (ex) {
        render($('#form-error', el), errorState(errorMessage(ex)));
      }
    });
  });
}
