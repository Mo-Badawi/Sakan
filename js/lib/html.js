// Tiny, safe templating. Every interpolated value is HTML-escaped unless it is
// wrapped in raw() or is itself the result of html``. This is our XSS defence:
// never build markup with string concatenation of user data.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const escape = (v) => String(v).replace(/[&<>"'`]/g, (c) => ESC[c]);

class SafeHTML {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

export const raw = (s) => new SafeHTML(String(s));

function toHTML(v) {
  if (v == null) return '';
  // Booleans render as "true"/"false" so attributes like aria-pressed="${on}" work.
  // For conditional markup always use a ternary: ${ok ? html`…` : ''}
  if (v === true || v === false) return String(v);
  if (v instanceof SafeHTML) return v.s;
  if (Array.isArray(v)) return v.map(toHTML).join('');
  return escape(v);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += toHTML(values[i]) + strings[i + 1];
  return new SafeHTML(out);
}

/** Replace an element's content with a template result. */
export function render(el, tpl) {
  el.innerHTML = toHTML(tpl);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Read a <form> into a plain object (multi-value fields become arrays). */
export function formData(form) {
  const fd = new FormData(form);
  const out = {};
  for (const [k, v] of fd.entries()) {
    if (k in out) out[k] = [].concat(out[k], v);
    else out[k] = typeof v === 'string' ? v.trim() : v;
  }
  return out;
}

/** Disable a button while an async action runs. */
export async function busy(btn, fn) {
  if (!btn) return fn();
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  try { return await fn(); } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
}
