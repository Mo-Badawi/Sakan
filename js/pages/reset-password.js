import { html, render, $, formData, busy } from '../lib/html.js';
import { updatePassword } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';
import { toastSuccess } from '../ui/toast.js';
import { navigate } from '../lib/router.js';
import { session } from '../lib/session.js';
import { homeFor } from '../ui/shell.js';
import { t } from '../lib/i18n.js';

export default function reset({ el }) {
  render(el, html`
    <div class="card auth-card">
      <h1>${t('كلمة مرور جديدة', 'New password')}</h1>
      <form class="form" id="reset-form" novalidate>
        <div id="form-msg"></div>
        <div class="field">
          <label for="password">${t('كلمة المرور الجديدة', 'New password')}</label>
          <input id="password" name="password" type="password" class="input" autocomplete="new-password" minlength="8" required dir="ltr">
        </div>
        <div class="field">
          <label for="confirm">${t('تأكيد كلمة المرور', 'Confirm password')}</label>
          <input id="confirm" name="confirm" type="password" class="input" autocomplete="new-password" required dir="ltr">
        </div>
        <button class="btn btn-primary btn-block" type="submit">${t('حفظ كلمة المرور', 'Save password')}</button>
      </form>
    </div>`);
  $('#reset-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { password, confirm } = formData(e.currentTarget);
    const msg = $('#form-msg', el);
    if ((password || '').length < 8) return render(msg, errorState(t('كلمة المرور يجب أن تكون 8 أحرف على الأقل.', 'Password must be at least 8 characters.')));
    if (password !== confirm) return render(msg, errorState(t('كلمتا المرور غير متطابقتين.', 'Passwords do not match.')));
    await busy(e.submitter, async () => {
      try {
        await updatePassword(password);
        toastSuccess(t('تم تغيير كلمة المرور', 'Password changed'));
        navigate(homeFor(session.role));
      } catch (ex) {
        render(msg, errorState(errorMessage(ex)));
      }
    });
  });
}
