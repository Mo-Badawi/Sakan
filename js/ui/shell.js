// Top bar (desktop) + bottom tab bar (mobile), adapted to the user's role.
// The globe button (language + theme) is shown to everyone, signed in or not.
import { html, render, $ } from '../lib/html.js';
import { icon } from './icons.js';
import { avatar } from './common.js';
import { session } from '../lib/session.js';
import { ROLES } from '../lib/format.js';
import { t, lang, setLang } from '../lib/i18n.js';
import { listingTitle, listingArea, nameL } from '../lib/l10n.js';
import { getTheme, setTheme } from '../lib/theme.js';
import { unreadCount } from '../services/notifications.js';
import { signOut } from '../services/auth.js';
import { navigate } from '../lib/router.js';

const NAV = {
  guest: [
    { href: '#/', label: t('الرئيسية', 'Home'), icon: 'home', match: /^\/$|^\/listing/ },
    { href: '#/how-it-works', label: t('كيف يعمل', 'How it works'), icon: 'info', match: /^\/how-it-works/ },
    { href: '#/owners', label: t('أضف سكنك', 'List your place'), icon: 'building', match: /^\/owners/ },
    { href: '#/login', label: t('دخول', 'Log in'), icon: 'user', match: /^\/(login|signup)/, mobileOnly: true },
  ],
  student: [
    { href: '#/', label: t('الرئيسية', 'Home'), icon: 'home', match: /^\/$|^\/listing/ },
    { href: '#/favorites', label: t('المفضلة', 'Saved'), icon: 'heart', match: /^\/favorites/ },
    { href: '#/bookings', label: t('حجوزاتي', 'My bookings'), icon: 'calendar', match: /^\/bookings/ },
    { href: '#/notifications', label: t('الإشعارات', 'Alerts'), icon: 'bell', match: /^\/notifications/, badge: true, mobileOnly: true },
    { href: '#/profile', label: t('حسابي', 'Account'), icon: 'user', match: /^\/profile/, mobileOnly: true },
  ],
  owner: [
    { href: '#/', label: t('الرئيسية', 'Home'), icon: 'home', match: /^\/$|^\/listing/, desktopOnly: true },
    { href: '#/owner', label: t('لوحتي', 'Dashboard'), icon: 'chart', match: /^\/owner\/?$/ },
    { href: '#/owner/listings', label: t('إعلاناتي', 'My listings'), icon: 'building', match: /^\/owner\/listings/ },
    { href: '#/owner/bookings', label: t('الحجوزات', 'Bookings'), icon: 'calendar', match: /^\/owner\/bookings/ },
    { href: '#/notifications', label: t('الإشعارات', 'Alerts'), icon: 'bell', match: /^\/notifications/, badge: true, mobileOnly: true },
    { href: '#/profile', label: t('حسابي', 'Account'), icon: 'user', match: /^\/profile/, mobileOnly: true },
  ],
  admin: [
    { href: '#/', label: t('الرئيسية', 'Home'), icon: 'home', match: /^\/$|^\/listing/, desktopOnly: true },
    { href: '#/admin', label: t('الإدارة', 'Admin'), icon: 'chart', match: /^\/admin\/?$/ },
    { href: '#/admin/listings', label: t('الإعلانات', 'Listings'), icon: 'building', match: /^\/admin\/listings/ },
    { href: '#/admin/bookings', label: t('الحجوزات', 'Bookings'), icon: 'calendar', match: /^\/admin\/bookings/ },
    { href: '#/admin/users', label: t('المستخدمون', 'Users'), icon: 'users', match: /^\/admin\/users/ },
    { href: '#/admin/commissions', label: t('العمولات', 'Commissions'), icon: 'coins', match: /^\/admin\/commissions/, desktopOnly: true },
    { href: '#/profile', label: t('حسابي', 'Account'), icon: 'user', match: /^\/profile/, mobileOnly: true },
  ],
};

let unread = 0;
let open = null; // 'menu' | 'prefs' | null

function items() {
  return NAV[session.signedIn ? session.role || 'student' : 'guest'];
}

/** Language + theme choices. Also used on the profile page. */
export function prefsControls() {
  const theme = getTheme();
  const opt = (group, value, label, ic, current) => html`
    <button type="button" class="seg-btn" data-pref="${group}" data-value="${value}" aria-pressed="${value === current}">
      ${ic ? icon(ic, 'icon-sm') : ''}<span>${label}</span>
    </button>`;
  return html`
    <div class="prefs">
      <div class="prefs-group">
        <span class="prefs-label">${icon('globe', 'icon-sm')} ${t('اللغة', 'Language')}</span>
        <div class="seg" role="group" aria-label="${t('اللغة', 'Language')}">
          ${opt('lang', 'ar', 'العربية', '', lang)}${opt('lang', 'en', 'English', '', lang)}
        </div>
      </div>
      <div class="prefs-group">
        <span class="prefs-label">${icon('sun2', 'icon-sm')} ${t('المظهر', 'Appearance')}</span>
        <div class="seg seg-3" role="group" aria-label="${t('المظهر', 'Appearance')}">
          ${opt('theme', 'light', t('فاتح', 'Light'), 'sun2', theme)}
          ${opt('theme', 'dark', t('داكن', 'Dark'), 'moon', theme)}
          ${opt('theme', 'system', t('تلقائي', 'Auto'), 'monitor', theme)}
        </div>
      </div>
    </div>`;
}

/** Handle clicks on prefsControls() buttons. Returns true when handled. */
export function handlePrefClick(target, rerender) {
  const b = target.closest('[data-pref]');
  if (!b) return false;
  if (b.dataset.pref === 'lang') setLang(b.dataset.value);
  if (b.dataset.pref === 'theme') { setTheme(b.dataset.value); rerender?.(); }
  return true;
}

export function renderShell(path = '/') {
  const list = items();
  const isCurrent = (it) => (it.match.test(path) ? 'page' : 'false');
  const dot = (it) => (it.badge && unread ? html`<span class="dot" dir="ltr">${unread > 9 ? '9+' : unread}</span>` : '');

  render($('#topnav'), list.filter((i) => !i.mobileOnly).map((it) =>
    html`<a href="${it.href}" aria-current="${isCurrent(it)}">${it.label}</a>`));

  render($('#tabbar'), list.filter((i) => !i.desktopOnly).map((it) =>
    html`<a href="${it.href}" aria-current="${isCurrent(it)}">${icon(it.icon)}<span>${it.label}</span>${dot(it)}</a>`));

  const prefsButton = html`
    <div class="user-menu">
      <button class="icon-btn" type="button" data-action="prefs" aria-haspopup="true" aria-expanded="${open === 'prefs'}"
        aria-label="${t('اللغة والمظهر', 'Language and appearance')}" title="${t('اللغة والمظهر', 'Language and appearance')}">
        ${icon('globe')}
      </button>
      ${open === 'prefs' ? html`<div class="menu menu-prefs">${prefsControls()}</div>` : ''}
    </div>`;

  const p = session.profile;
  render($('#topbar-actions'), session.signedIn ? html`
      ${prefsButton}
      <a class="icon-btn" href="#/notifications" aria-label="${t('الإشعارات', 'Notifications')}${unread ? ` (${unread})` : ''}">
        ${icon('bell')}${unread ? html`<span class="dot" dir="ltr">${unread > 9 ? '9+' : unread}</span>` : ''}
      </a>
      <div class="user-menu">
        <button class="icon-btn avatar-btn" type="button" data-action="menu" aria-haspopup="true" aria-expanded="${open === 'menu'}" aria-label="${t('قائمة الحساب', 'Account menu')}">
          ${avatar(p?.full_name)}
        </button>
        ${open === 'menu' ? html`
          <div class="menu" role="menu">
            <div class="menu-head"><strong>${nameL(p?.full_name) || session.user.email}</strong><small>${ROLES[p?.role] ?? ''}</small></div>
            <a href="#/profile" role="menuitem">${icon('user')} ${t('حسابي', 'My account')}</a>
            ${p?.role === 'student' ? html`<a href="#/bookings" role="menuitem">${icon('calendar')} ${t('حجوزاتي', 'My bookings')}</a>` : ''}
            ${p?.role === 'owner' ? html`<a href="#/owner/listings/new" role="menuitem">${icon('plus')} ${t('إضافة سكن', 'Add a place')}</a>` : ''}
            <a href="#/" role="menuitem">${icon('search')} ${t('تصفّح السكنات', 'Browse places')}</a>
            <a href="#/how-it-works" role="menuitem">${icon('info')} ${t('كيف يعمل سكن', 'How Sakan works')}</a>
            <button type="button" data-action="logout" role="menuitem">${icon('logout')} ${t('تسجيل الخروج', 'Log out')}</button>
          </div>` : ''}
      </div>`
    : html`
      ${prefsButton}
      <a class="btn btn-ghost" href="#/login">${t('تسجيل الدخول', 'Log in')}</a>
      <a class="btn btn-accent" href="#/signup">${t('إنشاء حساب', 'Sign up')}</a>`);
}

export async function refreshUnread(path) {
  if (!session.signedIn) { unread = 0; return; }
  const n = await unreadCount();
  if (n !== unread) { unread = n; renderShell(path); }
}

export function initShell(getPath) {
  const close = () => { if (open) { open = null; renderShell(getPath()); } };
  document.getElementById('topbar').addEventListener('click', async (e) => {
    if (handlePrefClick(e.target, () => renderShell(getPath()))) return;
    const a = e.target.closest('[data-action]');
    if (!a) {
      if (open && e.target.closest('.menu a')) close();
      return;
    }
    if (a.dataset.action === 'menu' || a.dataset.action === 'prefs') {
      open = open === a.dataset.action ? null : a.dataset.action;
      renderShell(getPath());
      if (open) $(`#topbar [data-action="${open}"]`)?.focus();
    }
    if (a.dataset.action === 'logout') {
      open = null;
      await signOut();
      navigate('/');
    }
  });
  document.addEventListener('click', (e) => {
    if (open && !e.target.closest('.user-menu')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}

export const homeFor = (role) => ({ owner: '/owner', admin: '/admin' }[role] ?? '/');
