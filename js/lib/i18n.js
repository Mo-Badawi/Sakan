// Language: Arabic (default, right-to-left) or English (left-to-right).
// The choice is fixed for a page load; switching saves it and reloads, so every
// module-level label is built once in the right language.
//
// Usage: t('عربي', 'English'). Keep both texts side by side at the call site,
// so nothing can go missing in one language.

const KEY = 'sakan.lang';
const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();

export const lang = saved === 'en' ? 'en' : 'ar';
export const isEn = lang === 'en';
export const dir = isEn ? 'ltr' : 'rtl';
export const locale = isEn ? 'en-GB' : 'ar-u-nu-latn'; // Arabic text with Western digits, as used locally

export const t = (ar, en) => (isEn ? en : ar);

export function setLang(next) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* private mode: keep current */ }
  location.reload();
}

/** Pick the right language from a row with `name` (Arabic) and `name_en` columns. */
export const pick = (ar, en) => (isEn && en ? en : ar);

document.documentElement.lang = lang;
document.documentElement.dir = dir;
