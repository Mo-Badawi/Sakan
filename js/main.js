// Entry point: routes, guards, session wiring.
import { t } from './lib/i18n.js'; // first: sets <html lang/dir>
import './lib/theme.js';
import { route, setNotFound, onBeforeEach, onAfterEach, start, current, refresh, navigate } from './lib/router.js';
import { initSession, onSessionChange, session } from './lib/session.js';
import { initShell, renderShell, refreshUnread, homeFor } from './ui/shell.js';
import { resetFavorites } from './services/favorites.js';
import { isPreview } from './config.js';
import { takeOAuthReturn } from './services/auth.js';
import { toastError } from './ui/toast.js';

const page = (p) => () => import(`./pages/${p}.js`);

// auth: must be signed in · roles: allowed roles · guestOnly: signed-in users are redirected
route('/', page('home'));
route('/listing/:id', page('listing'));
route('/how-it-works', page('how-it-works'));
route('/owners', page('owners'));
route('/login', page('login'), { guestOnly: true });
route('/signup', page('signup'), { guestOnly: true });
route('/forgot-password', page('forgot-password'), { guestOnly: true });
route('/reset-password', page('reset-password'), { auth: true });
route('/welcome', page('welcome'), { auth: true });
route('/profile', page('profile'), { auth: true });
route('/notifications', page('notifications'), { auth: true });
route('/favorites', page('favorites'), { auth: true, roles: ['student'] });
route('/bookings', page('bookings'), { auth: true, roles: ['student'] });
route('/bookings/:id', page('booking'), { auth: true });
route('/owner', page('owner/dashboard'), { auth: true, roles: ['owner'] });
route('/owner/listings', page('owner/listings'), { auth: true, roles: ['owner'] });
route('/owner/listings/new', page('owner/listing-form'), { auth: true, roles: ['owner', 'admin'] });
route('/owner/listings/:id/edit', page('owner/listing-form'), { auth: true, roles: ['owner', 'admin'] });
route('/owner/listings/:id/calendar', page('owner/calendar'), { auth: true, roles: ['owner', 'admin'] });
route('/owner/bookings', page('owner/bookings'), { auth: true, roles: ['owner'] });
route('/admin', page('admin/dashboard'), { auth: true, roles: ['admin'] });
route('/admin/listings', page('admin/listings'), { auth: true, roles: ['admin'] });
route('/admin/bookings', page('admin/bookings'), { auth: true, roles: ['admin'] });
route('/admin/users', page('admin/users'), { auth: true, roles: ['admin'] });
route('/admin/commissions', page('admin/commissions'), { auth: true, roles: ['admin'] });
route('/admin/settings', page('admin/settings'), { auth: true, roles: ['admin'] });
setNotFound(page('not-found'));

onBeforeEach(({ path, query, meta }) => {
  if (meta.auth && !session.signedIn) return { path: '/login', query: { next: path + (query && Object.keys(query).length ? '?' + new URLSearchParams(query) : '') } };
  if (meta.guestOnly && session.signedIn) {
    // After signing in, continue to where the user was going (internal paths only).
    const next = typeof query.next === 'string' && query.next.startsWith('/') && !query.next.startsWith('//') ? query.next : null;
    if (next) {
      const [p, qs = ''] = next.split('?');
      return { path: p, query: Object.fromEntries(new URLSearchParams(qs)) };
    }
    return { path: homeFor(session.role) };
  }
  if (meta.roles && !session.is(...meta.roles)) return { path: homeFor(session.role) };
  return null;
});

onAfterEach(({ path }) => {
  renderShell(path);
  refreshUnread(path);
  window.scrollTo(0, 0);
  const view = document.getElementById('view');
  if (document.activeElement && document.activeElement !== document.body && !view.contains(document.activeElement)) {
    view.focus({ preventScroll: true });
  }
});

// Text that lives in index.html.
function localizeStatic() {
  document.title = t('سكن – سكن طلابي باليوم والأسبوع', 'Sakan – Student housing by the night or week');
  document.querySelector('meta[name="description"]')?.setAttribute('content',
    t('سكن: احجز غرفة قرب جامعتك في فلسطين بالليلة أو بالأسبوع، بدون عقد شهري.',
      'Sakan: book a room near your university in Palestine by the night or the week, without a monthly lease.'));
  document.getElementById('skip-link').textContent = t('انتقل إلى المحتوى', 'Skip to content');
  const brand = document.querySelector('.brand');
  brand.setAttribute('aria-label', t('سكن – الرئيسية', 'Sakan – Home'));
  brand.querySelector('span').textContent = t('سكن', 'Sakan');
  document.getElementById('topnav').setAttribute('aria-label', t('القائمة الرئيسية', 'Main menu'));
  document.getElementById('tabbar').setAttribute('aria-label', t('التنقل السريع', 'Quick navigation'));
  document.querySelectorAll('noscript').forEach((n) => n.remove());
}

// "Show original" for text written in the other language (ui/common.js#userText).
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-show-original]');
  if (!btn) return;
  btn.nextElementSibling.hidden = false;
  btn.remove();
});

// Back from Google's sign-in page (?code= in the URL). New accounts finish their
// details on /welcome; everyone else continues to where they were going.
function afterGoogle() {
  const { intent, error } = takeOAuthReturn();
  if (error) {
    setTimeout(() => toastError(t('تعذّر تسجيل الدخول عبر Google. حاول مرة أخرى.', 'Could not sign in with Google. Please try again.')), 300);
    return;
  }
  if (!intent || !session.signedIn) return;
  const next = typeof intent.next === 'string' && intent.next.startsWith('/') && !intent.next.startsWith('//') ? intent.next : null;
  if (!session.profile?.phone) {
    const q = new URLSearchParams();
    if (intent.role === 'owner') q.set('role', 'owner');
    if (next) q.set('next', next);
    location.replace(`#/welcome${q.size ? `?${q}` : ''}`);
  } else if (next) {
    location.replace(`#${next}`);
  }
}

async function boot() {
  localizeStatic();
  if (isPreview) {
    const note = document.createElement('div');
    note.className = 'preview-banner';
    note.setAttribute('role', 'note');
    note.textContent = t('نسخة عرض ببيانات تجريبية: التصفح يعمل، أما الحسابات والحجز فتعمل بعد ربط قاعدة البيانات.',
      'Preview with demo data: browsing works; accounts and booking work once the database is connected.');
    document.body.prepend(note);
  }
  const { recovery } = await initSession();
  if (recovery) location.replace('#/reset-password');
  else afterGoogle();
  initShell(() => current().path);

  onSessionChange((s, event) => {
    if (event === 'PASSWORD_RECOVERY') return navigate('/reset-password');
    if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') resetFavorites();
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'PROFILE_UPDATED' || event === 'USER_UPDATED') {
      // Re-run guards and redraw navigation for the new identity.
      if (event === 'PROFILE_UPDATED') renderShell(current().path);
      else refresh();
    }
  });

  setInterval(() => refreshUnread(current().path), 60000);
  await start();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
