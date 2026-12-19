import { html, render, $, formData, busy } from '../lib/html.js';
import { updatePassword } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';
import { toastSuccess } from '../ui/toast.js';
import { navigate } from '../lib/router.js';
import { session } from '../lib/session.js';
import { homeFor } from '../ui/shell.js';

export default function reset({ el }) {
  render(el, html`
    <div class="card auth-card">
      <h1>كلمة مرور جديدة</h1>
      <form class="form" id="reset-form" novalidate>
        <div id="form-msg"></div>
        <div class="field">
          <label for="password">كلمة المرور الجديدة</label>
          <input id="password" name="password" type="password" class="input" autocomplete="new-password" minlength="8" required dir="ltr">
        </div>
        <div class="field">
          <label for="confirm">تأكيد كلمة المرور</label>
          <input id="confirm" name="confirm" type="password" class="input" autocomplete="new-password" required dir="ltr">
        </div>
        <button class="btn btn-primary btn-block" type="submit">حفظ كلمة المرور</button>
      </form>
    </div>`);
  $('#reset-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { password, confirm } = formData(e.currentTarget);
    const msg = $('#form-msg', el);
    if ((password || '').length < 8) return render(msg, errorState('كلمة المرور يجب أن تكون 8 أحرف على الأقل.'));
    if (password !== confirm) return render(msg, errorState('كلمتا المرور غير متطابقتين.'));
    await busy(e.submitter, async () => {
      try {
        await updatePassword(password);
        toastSuccess('تم تغيير كلمة المرور');
        navigate(homeFor(session.role));
      } catch (ex) {
        render(msg, errorState(errorMessage(ex)));
      }
    });
  });
}
