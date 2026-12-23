import { html, render, $, formData, busy } from '../lib/html.js';
import { signIn } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { errorState } from '../ui/common.js';
import { t } from '../lib/i18n.js';
import { mountGoogle } from '../ui/google.js';

export default function login({ el, query }) {
  const next = query.next ? `?next=${encodeURIComponent(query.next)}` : '';
  render(el, html`
    <div class="card auth-card">
      <h1>${t('تسجيل الدخول', 'Log in')}</h1>
      <p class="muted">${t('أهلاً بعودتك إلى سكن.', 'Welcome back to Sakan.')}</p>
      <div id="google-slot"></div>
      <form class="form" id="login-form" novalidate>
        <div id="form-error"></div>
        <div class="field">
          <label for="email">${t('البريد الإلكتروني', 'Email')}</label>
          <input id="email" name="email" type="email" class="input ltr" autocomplete="email" required dir="ltr">
        </div>
        <div class="field">
          <label for="password">${t('كلمة المرور', 'Password')}</label>
          <input id="password" name="password" type="password" class="input" autocomplete="current-password" required dir="ltr">
        </div>
        <button class="btn btn-primary btn-lg btn-block" type="submit">${t('دخول', 'Log in')}</button>
        <div class="row-between">
          <a href="#/forgot-password">${t('نسيت كلمة المرور؟', 'Forgot password?')}</a>
          <a href="#/signup${next}">${t('إنشاء حساب جديد', 'Create an account')}</a>
        </div>
      </form>
    </div>`);

  mountGoogle($('#google-slot', el), { next: query.next || null });

  $('#login-form', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const { email, password } = formData(e.currentTarget);
    const err = $('#form-error', el);
    if (!email || !password) return render(err, errorState(t('أدخل البريد الإلكتروني وكلمة المرور.', 'Enter your email and password.')));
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
