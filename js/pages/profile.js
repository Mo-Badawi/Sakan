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
import { ROLES } from '../lib/format.js';
import { PHONE_RE, cleanPhone } from './signup.js';

export default async function profile({ el, query }) {
  const p = session.profile;
  const universities = await getUniversities();
  render(el, html`
    <div class="page-head"><h1>حسابي</h1></div>
    <div class="split">
      <div class="stack">
        <form class="card form" id="profile-form" novalidate>
          <div class="host">${avatar(p.full_name, 'avatar-lg')}<div><strong>${p.full_name}</strong><small>${session.user.email} · ${ROLES[p.role]}${p.verified ? ' · موثّق' : ''}</small></div></div>
          ${query.next ? html`<div class="alert alert-info">${icon('info')} أضف رقم هاتفك لإكمال الحجز.</div>` : ''}
          <div id="form-error"></div>
          <div class="field"><label for="full_name">الاسم الكامل</label><input id="full_name" name="full_name" class="input" value="${p.full_name}" maxlength="80" required></div>
          <div class="field"><label for="phone">رقم الجوال (واتساب)</label><input id="phone" name="phone" class="input" type="tel" dir="ltr" value="${p.phone ?? ''}" required>
            <span class="hint">يظهر فقط للطرف الآخر بعد قبول الحجز.</span></div>
          <div class="field"><label for="university_id">${p.role === 'owner' ? 'أقرب جامعة' : 'الجامعة'}</label>
            <select id="university_id" name="university_id" class="select"><option value="">—</option>
              ${universities.map((u) => html`<option value="${u.id}" ${u.id === p.university_id ? 'selected' : ''}>${u.name_ar}</option>`)}</select></div>
          <button class="btn btn-primary" type="submit">حفظ التغييرات</button>
        </form>

        <form class="card form" id="password-form" novalidate>
          <h3 class="mb-0">تغيير كلمة المرور</h3>
          <div class="field"><label for="new-password">كلمة المرور الجديدة</label><input id="new-password" name="password" type="password" class="input" dir="ltr" autocomplete="new-password" minlength="8"></div>
          <button class="btn btn-secondary" type="submit">تحديث كلمة المرور</button>
        </form>
      </div>
      <aside class="stack">
        ${p.role === 'student' ? html`
          <div class="card">
            <h3>${icon('key')} عندك سكن تريد تأجيره؟</h3>
            <p class="muted">حوّل حسابك إلى حساب مالك لتضيف إعلاناتك. لن تتمكن بعدها من الحجز بنفس الحساب.</p>
            <button class="btn btn-secondary btn-block" data-action="become-owner">التحويل إلى حساب مالك</button>
          </div>` : ''}
        ${p.role === 'owner' && !p.verified ? html`
          <div class="card">
            <h3>${icon('shield')} توثيق الحساب</h3>
            <p class="muted mb-0">يتواصل فريق سكن مع المالكين الجدد للتحقق من الهوية وملكية السكن. الحسابات الموثّقة تظهر أولاً في نتائج البحث.</p>
          </div>` : ''}
        <button class="btn btn-danger btn-block" data-action="logout">${icon('logout')} تسجيل الخروج</button>
      </aside>
    </div>`);

  $('#profile-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = formData(e.currentTarget);
    const phone = cleanPhone(d.phone);
    if (!d.full_name || d.full_name.length < 3) return render($('#form-error', el), errorState('أدخل اسمك الكامل.'));
    if (!PHONE_RE.test(phone)) return render($('#form-error', el), errorState('أدخل رقم جوال صحيحاً.'));
    await busy(e.submitter, async () => {
      try {
        await updateProfile(p.id, { full_name: d.full_name, phone, university_id: d.university_id ? Number(d.university_id) : null });
        toastSuccess('تم حفظ بياناتك');
        if (query.next?.startsWith('/')) navigate(query.next);
      } catch (err) { render($('#form-error', el), errorState(errorMessage(err))); }
    });
  });

  $('#password-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = e.currentTarget.password.value;
    if (pw.length < 8) return toastError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
    await busy(e.submitter, async () => {
      try { await updatePassword(pw); e.target.reset(); toastSuccess('تم تحديث كلمة المرور'); } catch (err) { toastError(errorMessage(err)); }
    });
  });

  el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'logout') { await signOut(); navigate('/'); }
    if (a.dataset.action === 'become-owner') {
      if (!(await confirmDialog({ title: 'التحويل إلى حساب مالك؟', body: 'يمكنك بعدها إضافة إعلانات واستقبال طلبات الحجز. للحجز كطالب ستحتاج حساباً آخر.', confirm: 'تحويل' }))) return;
      try { await becomeOwner(p.id); toastSuccess('أصبح حسابك حساب مالك'); navigate('/owner'); } catch (err) { toastError(errorMessage(err)); }
    }
  });
}
