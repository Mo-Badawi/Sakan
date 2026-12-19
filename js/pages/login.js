import { html, render, $, formData, busy } from '../lib/html.js';
import { signIn } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';

export default function login({ el, query }) {
  const next = query.next ? `?next=${encodeURIComponent(query.next)}` : '';
  render(el, html`
    <div class="card auth-card">
      <h1>تسجيل الدخول</h1>
      <p class="muted">أهلاً بعودتك إلى سكن.</p>
      <form class="form" id="login-form" novalidate>
        <div id="form-error"></div>
        <div class="field">
          <label for="email">البريد الإلكتروني</label>
          <input id="email" name="email" type="email" class="input ltr" autocomplete="email" required dir="ltr">
        </div>
        <div class="field">
          <label for="password">كلمة المرور</label>
          <input id="password" name="password" type="password" class="input" autocomplete="current-password" required dir="ltr">
        </div>
        <button class="btn btn-primary btn-lg btn-block" type="submit">دخول</button>
        <div class="row-between">
          <a href="#/forgot-password">نسيت كلمة المرور؟</a>
          <a href="#/signup${next}">إنشاء حساب جديد</a>
        </div>
      </form>
    </div>`);

  $('#login-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { email, password } = formData(e.currentTarget);
    const err = $('#form-error', el);
    if (!email || !password) return render(err, errorState('أدخل البريد الإلكتروني وكلمة المرور.'));
    await busy(e.submitter, async () => {
      try {
        await signIn(email, password);
        // The SIGNED_IN event re-runs the route guard, which continues to ?next= or the home for this role.
      } catch (ex) {
        render(err, errorState(errorMessage(ex)));
      }
    });
  });
}
