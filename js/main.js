// Entry point: routes, guards, session wiring.
import { route, setNotFound, onBeforeEach, onAfterEach, start, current, refresh, navigate } from './lib/router.js';
import { initSession, onSessionChange, session } from './lib/session.js';
import { initShell, renderShell, refreshUnread, homeFor } from './ui/shell.js';
import { resetFavorites } from './services/favorites.js';
import { isPreview } from './config.js';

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

async function boot() {
  if (isPreview) {
    const note = document.createElement('div');
    note.className = 'preview-banner';
    note.setAttribute('role', 'note');
    note.textContent = 'نسخة عرض ببيانات تجريبية: التصفح يعمل، أما الحسابات والحجز فتعمل بعد ربط قاعدة البيانات.';
    document.body.prepend(note);
  }
  const { recovery } = await initSession();
  if (recovery) location.replace('#/reset-password');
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
