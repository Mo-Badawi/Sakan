import { html, render, $, formData, busy } from '../lib/html.js';
import { sendPasswordReset } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';
import { t } from '../lib/i18n.js';

export default function forgot({ el }) {
  render(el, html`
    <div class="card auth-card">
      <h1>${t('استعادة كلمة المرور', 'Reset your password')}</h1>
      <p class="muted">${t('أدخل بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.', 'Enter your email and we will send you a link to set a new password.')}</p>
      <form class="form" id="forgot-form" novalidate>
        <div id="form-msg"></div>
        <div class="field">
          <label for="email">${t('البريد الإلكتروني', 'Email')}</label>
          <input id="email" name="email" type="email" class="input" autocomplete="email" required dir="ltr">
        </div>
        <button class="btn btn-primary btn-block" type="submit">${t('أرسل الرابط', 'Send link')}</button>
        <a href="#/login" class="text-center">${t('العودة لتسجيل الدخول', 'Back to log in')}</a>
      </form>
    </div>`);
  $('#forgot-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { email } = formData(e.currentTarget);
    const msg = $('#form-msg', el);
    if (!email) return render(msg, errorState(t('أدخل بريدك الإلكتروني.', 'Enter your email.')));
    await busy(e.submitter, async () => {
      try {
        await sendPasswordReset(email);
        render(msg, html`<div class="alert alert-success" role="status">${t('إن كان البريد مسجّلاً لدينا فستصلك رسالة خلال دقائق. افتح الرابط من نفس المتصفح.', 'If this email is registered, a message will arrive within minutes. Open the link in this same browser.')}</div>`);
      } catch (ex) {
        render(msg, errorState(errorMessage(ex)));
      }
    });
  });
}
