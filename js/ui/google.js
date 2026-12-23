// "Continue with Google" for the log-in and sign-up pages. Renders nothing until
// Google sign-in is switched on in Supabase.
import { html, raw, render } from '../lib/html.js';
import { t } from '../lib/i18n.js';
import { googleEnabled, signInWithGoogle } from '../services/auth.js';
import { errorMessage } from '../lib/errors.js';
import { toastError } from './toast.js';

// Google's "G" mark in its brand colours (brand asset: not themed).
const G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.4 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

/** Fill `slot` with the Google button and an "or" divider. `getRole` reads the chosen account type. */
export async function mountGoogle(slot, { next = null, getRole = () => null, signup = false } = {}) {
  if (!(await googleEnabled())) return;
  render(slot, html`
    <button type="button" class="btn btn-google btn-lg btn-block" data-google>
      ${raw(G)}<span>${signup ? t('التسجيل باستخدام Google', 'Sign up with Google') : t('المتابعة باستخدام Google', 'Continue with Google')}</span>
    </button>
    <div class="or-divider"><span>${t('أو بالبريد الإلكتروني', 'or with email')}</span></div>`);
  const btn = slot.querySelector('[data-google]');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await signInWithGoogle({ role: getRole(), next });
    } catch (ex) {
      btn.disabled = false;
      toastError(errorMessage(ex));
    }
  });
}
