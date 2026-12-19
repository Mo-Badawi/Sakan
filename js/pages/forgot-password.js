import { html, render, $, formData, busy } from '../lib/html.js';
import { sendPasswordReset } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';

export default function forgot({ el }) {
  render(el, html`
    <div class="card auth-card">
      <h1>استعادة كلمة المرور</h1>
      <p class="muted">أدخل بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.</p>
      <form class="form" id="forgot-form" novalidate>
        <div id="form-msg"></div>
        <div class="field">
          <label for="email">البريد الإلكتروني</label>
          <input id="email" name="email" type="email" class="input" autocomplete="email" required dir="ltr">
        </div>
        <button class="btn btn-primary btn-block" type="submit">أرسل الرابط</button>
        <a href="#/login" class="text-center">العودة لتسجيل الدخول</a>
      </form>
    </div>`);
  $('#forgot-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { email } = formData(e.currentTarget);
    const msg = $('#form-msg', el);
    if (!email) return render(msg, errorState('أدخل بريدك الإلكتروني.'));
    await busy(e.submitter, async () => {
      try {
        await sendPasswordReset(email);
        render(msg, html`<div class="alert alert-success" role="status">إن كان البريد مسجّلاً لدينا فستصلك رسالة خلال دقائق. افتح الرابط من نفس المتصفح.</div>`);
      } catch (ex) {
        render(msg, errorState(errorMessage(ex)));
      }
    });
  });
}
