import { html, render, $, formData, busy } from '../lib/html.js';
import { icon } from '../ui/icons.js';
import { avatar, errorState } from '../ui/common.js';
import { session } from '../lib/session.js';
import { updateProfile, becomeOwner, updatePassword, signOut } from '../services/auth.js';
import { getUniversities } from '../services/meta.js';
import { errorMessage } from '../lib/errors.js';
import { toastSuccess, toastError } from '../ui/toast.js';
import { confirmDialog } from '../ui/modal.js';
import { navigate } from '../lib/router.js';
import { ROLES, uniName } from '../lib/format.js';
import { prefsControls, handlePrefClick } from '../ui/shell.js';
import { PHONE_RE, cleanPhone } from './signup.js';
import { t } from '../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../lib/l10n.js';

export default async function profile({ el, query }) {
  const p = session.profile;
  const universities = await getUniversities();
  render(el, html`
    <div class="page-head"><h1>${t('حسابي', 'My account')}</h1></div>
    <div class="split">
      <div class="stack">
        <form class="card form" id="profile-form" novalidate>
          <div class="host">${avatar(p.full_name, 'avatar-lg')}<div><strong>${nameL(p.full_name)}</strong><small>${session.user.email} · ${ROLES[p.role]}${p.verified ? html`${t(' · موثّق', ' · Verified')}` : ''}</small></div></div>
          ${query.next ? html`<div class="alert alert-info">${icon('info')} ${t('أضف رقم هاتفك لإكمال الحجز.', 'Add your phone number to finish booking.')}</div>` : ''}
          <div id="form-error"></div>
          <div class="field"><label for="full_name">${t('الاسم الكامل', 'Full name')}</label><input id="full_name" name="full_name" class="input" value="${p.full_name}" maxlength="80" required></div>
          <div class="field"><label for="phone">${t('رقم الجوال (واتساب)', 'Mobile number (WhatsApp)')}</label><input id="phone" name="phone" class="input" type="tel" dir="ltr" value="${p.phone ?? ''}" required>
            <span class="hint">${t('يظهر فقط للطرف الآخر بعد قبول الحجز.', 'Shown only to the other side once a booking is accepted.')}</span></div>
          <div class="field"><label for="university_id">${p.role === 'owner' ? t('أقرب جامعة', 'Nearest university') : t('الجامعة', 'University')}</label>
            <select id="university_id" name="university_id" class="select"><option value="">—</option>
              ${universities.map((u) => html`<option value="${u.id}" ${u.id === p.university_id ? 'selected' : ''}>${uniName(u)}</option>`)}</select></div>
          <button class="btn btn-primary" type="submit">${t('حفظ التغييرات', 'Save changes')}</button>
        </form>

        <form class="card form" id="password-form" novalidate>
          <h3 class="mb-0">${t('تغيير كلمة المرور', 'Change password')}</h3>
          <div class="field"><label for="new-password">${t('كلمة المرور الجديدة', 'New password')}</label><input id="new-password" name="password" type="password" class="input" dir="ltr" autocomplete="new-password" minlength="8"></div>
          <button class="btn btn-secondary" type="submit">${t('تحديث كلمة المرور', 'Update password')}</button>
        </form>
      </div>
      <aside class="stack">
        <div class="card" id="prefs-card">
          <h3>${icon('sliders')} ${t('اللغة والمظهر', 'Language & appearance')}</h3>
          <div id="prefs-slot">${prefsControls()}</div>
        </div>
        ${p.role === 'student' ? html`
          <div class="card">
            <h3>${icon('key')} ${t('عندك سكن تريد تأجيره؟', 'Have a place to rent out?')}</h3>
            <p class="muted">${t('حوّل حسابك إلى حساب مالك لتضيف إعلاناتك. لن تتمكن بعدها من الحجز بنفس الحساب.', 'Switch to an owner account to add your listings. You will not be able to book with the same account afterwards.')}</p>
            <button class="btn btn-secondary btn-block" data-action="become-owner">${t('التحويل إلى حساب مالك', 'Switch to owner account')}</button>
          </div>` : ''}
        ${p.role === 'owner' && !p.verified ? html`
          <div class="card">
            <h3>${icon('shield')} ${t('توثيق الحساب', 'Account verification')}</h3>
            <p class="muted mb-0">${t('يتواصل فريق سكن مع المالكين الجدد للتحقق من الهوية وملكية السكن. الحسابات الموثّقة تظهر أولاً في نتائج البحث.', 'The Sakan team contacts new owners to verify identity and ownership. Verified accounts show first in search results.')}</p>
          </div>` : ''}
        <button class="btn btn-danger btn-block" data-action="logout">${icon('logout')} ${t('تسجيل الخروج', 'Log out')}</button>
      </aside>
    </div>`);

  $('#profile-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(e.currentTarget);
    const phone = cleanPhone(d.phone);
    if (!d.full_name || d.full_name.length < 3) return render($('#form-error', el), errorState(t('أدخل اسمك الكامل.', 'Enter your full name.')));
    if (!PHONE_RE.test(phone)) return render($('#form-error', el), errorState(t('أدخل رقم جوال صحيحاً.', 'Enter a valid mobile number.')));
    await busy(e.submitter, async () => {
      try {
        await updateProfile(p.id, { full_name: d.full_name, phone, university_id: d.university_id ? Number(d.university_id) : null });
        toastSuccess(t('تم حفظ بياناتك', 'Your details were saved'));
        if (query.next?.startsWith('/')) navigate(query.next);
      } catch (err) { render($('#form-error', el), errorState(errorMessage(err))); }
    });
  });

  $('#password-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = e.currentTarget.password.value;
    if (pw.length < 8) return toastError(t('كلمة المرور يجب أن تكون 8 أحرف على الأقل.', 'Password must be at least 8 characters.'));
    await busy(e.submitter, async () => {
      try { await updatePassword(pw); e.target.reset(); toastSuccess(t('تم تحديث كلمة المرور', 'Password updated')); } catch (err) { toastError(errorMessage(err)); }
    });
  });

  el.addEventListener('click', async (e) => {
    if (handlePrefClick(e.target, () => render($('#prefs-slot', el), prefsControls()))) return;
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'logout') { await signOut(); navigate('/'); }
    if (a.dataset.action === 'become-owner') {
      if (!(await confirmDialog({ title: t('التحويل إلى حساب مالك؟', 'Switch to an owner account?'), body: t('يمكنك بعدها إضافة إعلانات واستقبال طلبات الحجز. للحجز كطالب ستحتاج حساباً آخر.', 'You can then add listings and receive booking requests. To book as a student you will need another account.'), confirm: t('تحويل', 'Switch') }))) return;
      try { await becomeOwner(p.id); toastSuccess(t('أصبح حسابك حساب مالك', 'Your account is now an owner account')); navigate('/owner'); } catch (err) { toastError(errorMessage(err)); }
    }
  });
}
