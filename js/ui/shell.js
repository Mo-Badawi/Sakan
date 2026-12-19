// Top bar (desktop) + bottom tab bar (mobile), adapted to the user's role.
import { html, render, $ } from '../lib/html.js';
import { icon } from './icons.js';
import { avatar } from './common.js';
import { session } from '../lib/session.js';
import { ROLES } from '../lib/format.js';
import { unreadCount } from '../services/notifications.js';
import { signOut } from '../services/auth.js';
import { navigate } from '../lib/router.js';

const NAV = {
  guest: [
    { href: '#/', label: 'الرئيسية', icon: 'home', match: /^\/$/ },
    { href: '#/how-it-works', label: 'كيف يعمل', icon: 'info', match: /^\/how-it-works/ },
    { href: '#/owners', label: 'أضف سكنك', icon: 'building', match: /^\/owners/ },
    { href: '#/login', label: 'دخول', icon: 'user', match: /^\/(login|signup)/, mobileOnly: true },
  ],
  student: [
    { href: '#/', label: 'استكشف', icon: 'search', match: /^\/$|^\/listing/ },
    { href: '#/favorites', label: 'المفضلة', icon: 'heart', match: /^\/favorites/ },
    { href: '#/bookings', label: 'حجوزاتي', icon: 'calendar', match: /^\/bookings/ },
    { href: '#/notifications', label: 'الإشعارات', icon: 'bell', match: /^\/notifications/, badge: true, mobileOnly: true },
    { href: '#/profile', label: 'حسابي', icon: 'user', match: /^\/profile/, mobileOnly: true },
  ],
  owner: [
    { href: '#/owner', label: 'لوحتي', icon: 'chart', match: /^\/owner\/?$/ },
    { href: '#/owner/listings', label: 'إعلاناتي', icon: 'building', match: /^\/owner\/listings/ },
    { href: '#/owner/bookings', label: 'الحجوزات', icon: 'calendar', match: /^\/owner\/bookings/ },
    { href: '#/notifications', label: 'الإشعارات', icon: 'bell', match: /^\/notifications/, badge: true, mobileOnly: true },
    { href: '#/profile', label: 'حسابي', icon: 'user', match: /^\/profile/, mobileOnly: true },
  ],
  admin: [
    { href: '#/admin', label: 'الإدارة', icon: 'chart', match: /^\/admin\/?$/ },
    { href: '#/admin/listings', label: 'الإعلانات', icon: 'building', match: /^\/admin\/listings/ },
    { href: '#/admin/bookings', label: 'الحجوزات', icon: 'calendar', match: /^\/admin\/bookings/ },
    { href: '#/admin/users', label: 'المستخدمون', icon: 'users', match: /^\/admin\/users/ },
    { href: '#/admin/commissions', label: 'العمولات', icon: 'coins', match: /^\/admin\/commissions/, desktopOnly: true },
    { href: '#/profile', label: 'حسابي', icon: 'user', match: /^\/profile/, mobileOnly: true },
  ],
};

let unread = 0;
let menuOpen = false;

function items() {
  return NAV[session.signedIn ? session.role || 'student' : 'guest'];
}

export function renderShell(path = '/') {
  const list = items();
  const isCurrent = (it) => (it.match.test(path) ? 'page' : 'false');
  const dot = (it) => (it.badge && unread ? html`<span class="dot" dir="ltr">${unread > 9 ? '9+' : unread}</span>` : '');

  render($('#topnav'), list.filter((i) => !i.mobileOnly).map((it) =>
    html`<a href="${it.href}" aria-current="${isCurrent(it)}">${it.label}</a>`));

  render($('#tabbar'), list.filter((i) => !i.desktopOnly).map((it) =>
    html`<a href="${it.href}" aria-current="${isCurrent(it)}">${icon(it.icon)}<span>${it.label}</span>${dot(it)}</a>`));

  const p = session.profile;
  render($('#topbar-actions'), session.signedIn ? html`
      <a class="icon-btn" href="#/notifications" aria-label="الإشعارات${unread ? ` (${unread} جديدة)` : ''}">
        ${icon('bell')}${unread ? html`<span class="dot" dir="ltr">${unread > 9 ? '9+' : unread}</span>` : ''}
      </a>
      <div class="user-menu">
        <button class="icon-btn" type="button" data-action="menu" aria-haspopup="true" aria-expanded="${menuOpen}" aria-label="قائمة الحساب" style="border-radius:50%;padding:0;border:0">
          ${avatar(p?.full_name)}
        </button>
        ${menuOpen ? html`
          <div class="menu" role="menu">
            <div class="menu-head"><strong>${p?.full_name || session.user.email}</strong><small>${ROLES[p?.role] ?? ''}</small></div>
            <a href="#/profile" role="menuitem">${icon('user')} حسابي</a>
            ${p?.role === 'student' ? html`<a href="#/bookings" role="menuitem">${icon('calendar')} حجوزاتي</a>` : ''}
            ${p?.role === 'owner' ? html`<a href="#/owner/listings/new" role="menuitem">${icon('plus')} إضافة سكن</a>` : ''}
            <a href="#/" role="menuitem">${icon('search')} تصفّح السكنات</a>
            <a href="#/how-it-works" role="menuitem">${icon('info')} كيف يعمل سكن</a>
            <button type="button" data-action="logout" role="menuitem">${icon('logout')} تسجيل الخروج</button>
          </div>` : ''}
      </div>`
    : html`
      <a class="btn btn-ghost" href="#/login">تسجيل الدخول</a>
      <a class="btn btn-primary" href="#/signup">إنشاء حساب</a>`);
}

export async function refreshUnread(path) {
  if (!session.signedIn) { unread = 0; return; }
  const n = await unreadCount();
  if (n !== unread) { unread = n; renderShell(path); }
}

export function initShell(getPath) {
  document.getElementById('topbar').addEventListener('click', async (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) {
      if (menuOpen && e.target.closest('.menu a')) { menuOpen = false; renderShell(getPath()); }
      return;
    }
    if (a.dataset.action === 'menu') { menuOpen = !menuOpen; renderShell(getPath()); }
    if (a.dataset.action === 'logout') {
      menuOpen = false;
      await signOut();
      navigate('/');
    }
  });
  document.addEventListener('click', (e) => {
    if (menuOpen && !e.target.closest('.user-menu')) { menuOpen = false; renderShell(getPath()); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) { menuOpen = false; renderShell(getPath()); }
  });
}

export const homeFor = (role) => ({ owner: '/owner', admin: '/admin' }[role] ?? '/');
