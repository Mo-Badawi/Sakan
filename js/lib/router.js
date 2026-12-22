// Hash router: #/path/:param?query. Hash URLs work on any static host
// (GitHub Pages, Netlify) without server rewrite rules.
import { t } from './i18n.js';

const routes = [];
let notFound = null;
let beforeEach = null;
let afterEach = null;
let cleanup = null;
let renderToken = 0;

export function route(path, load, meta = {}) {
  const keys = [];
  const pattern = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ path, pattern, keys, load, meta });
}
export const setNotFound = (load) => { notFound = load; };
export const onBeforeEach = (fn) => { beforeEach = fn; };
export const onAfterEach = (fn) => { afterEach = fn; };

export function current() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = h.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function href(path, query = {}) {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null)).toString();
  return '#' + path + (qs ? '?' + qs : '');
}

export function navigate(path, query, { replace = false } = {}) {
  const target = href(path, query);
  if (target === location.hash) return refresh();
  if (replace) location.replace(target);
  else location.hash = target;
}

export async function refresh() {
  const token = ++renderToken;
  const { path, query } = current();
  let match = null;
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      match = { ...r, params };
      break;
    }
  }
  const ctx = { path, query, params: match?.params ?? {}, meta: match?.meta ?? {} };
  if (beforeEach) {
    const redirect = await beforeEach(ctx);
    if (token !== renderToken) return;
    if (redirect) return navigate(redirect.path, redirect.query, { replace: true });
  }
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* ignore */ } }
  cleanup = null;

  const view = document.getElementById('view');
  const load = match ? match.load : notFound;
  // Each page gets a fresh container, so event listeners a page attaches to `el`
  // are discarded with it on the next navigation.
  const el = document.createElement('div');
  el.className = 'page view-enter';
  try {
    const mod = await load();
    if (token !== renderToken) return;
    view.replaceChildren(el);
    cleanup = await mod.default({ ...ctx, el });
  } catch (err) {
    console.error(err);
    if (token !== renderToken) return;
    el.innerHTML = t('<div class="empty"><h3>حدث خطأ غير متوقع</h3><p>حاول تحديث الصفحة.</p></div>',
      '<div class="empty"><h3>Something went wrong</h3><p>Try refreshing the page.</p></div>');
    view.replaceChildren(el);
  }
  if (token !== renderToken) return;
  afterEach?.(ctx);
}

export function start() {
  window.addEventListener('hashchange', refresh);
  return refresh();
}
