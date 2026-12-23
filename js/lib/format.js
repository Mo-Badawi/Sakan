// Formatting and labels shared across the UI (Arabic and English).
import { t, isEn, locale as LOCALE, pick } from './i18n.js';

export const money = (n) =>
  `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ₪`;

const dFull = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'long' });
const dShort = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const dMonth = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
const dTime = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Parse 'YYYY-MM-DD' as a local calendar date (no timezone drift). */
export function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function isoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export const today = () => isoDate(new Date());
export function addDays(iso, n) {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}
export const nightsBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);

export const fmtDate = (iso) => (iso ? dFull.format(parseDate(iso)) : '—');
export const fmtShort = (iso) => (iso ? dShort.format(parseDate(iso)) : '—');
export const fmtMonth = (date) => dMonth.format(date);
export const fmtDateTime = (ts) => (ts ? dTime.format(new Date(ts)) : '—');
export const fmtRange = (a, b) => `${fmtShort(a)} ${isEn ? '→' : '←'} ${fmtShort(b)}`;

export function nightsLabel(n) {
  if (isEn) return n === 1 ? '1 night' : `${n} nights`;
  if (n === 1) return 'ليلة واحدة';
  if (n === 2) return 'ليلتان';
  if (n >= 3 && n <= 10) return `${n} ليالٍ`;
  return `${n} ليلة`;
}

export function timeAgo(ts) {
  const s = Math.round((Date.now() - new Date(ts)) / 1000);
  if (s < 60) return t('الآن', 'just now');
  const m = Math.round(s / 60);
  if (m < 60) return t(`منذ ${m} د`, `${m} min ago`);
  const h = Math.round(m / 60);
  if (h < 24) return t(`منذ ${h} س`, `${h} h ago`);
  const d = Math.round(h / 24);
  if (d < 30) return t(`منذ ${d} يوم`, d === 1 ? 'yesterday' : `${d} days ago`);
  return fmtDateTime(ts);
}

export function timeLeft(ts) {
  const ms = new Date(ts) - Date.now();
  if (ms <= 0) return t('انتهت المهلة', 'Time is up');
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (isEn) return h > 0 ? `${h} h ${m} min left` : `${m} min left`;
  return h > 0 ? `متبقٍ ${h} س ${m} د` : `متبقٍ ${m} د`;
}

export const distanceLabel = (m) => {
  if (m == null) return null;
  if (isEn) return m < 1000 ? `${m} m from campus` : `${(m / 1000).toFixed(1)} km from campus`;
  return m < 1000 ? `${m} م من الجامعة` : `${(m / 1000).toFixed(1)} كم من الجامعة`;
};

/** Same formula as private.calc_total() in the database. The server is authoritative. */
export function calcTotal(priceNight, priceWeek, nights) {
  const n = Number(priceNight);
  if (priceWeek == null || priceWeek === '') return nights * n;
  const w = Number(priceWeek);
  return Math.min(nights * n, Math.floor(nights / 7) * w + (nights % 7) * n);
}

export const LISTING_TYPES = {
  room: t('غرفة خاصة', 'Private room'),
  shared_room: t('سرير في غرفة مشتركة', 'Bed in a shared room'),
  studio: t('استوديو', 'Studio'),
  apartment: t('شقة كاملة', 'Whole apartment'),
};

export const GENDERS = {
  female: t('للطالبات فقط', 'Female students only'),
  male: t('للطلاب فقط', 'Male students only'),
  any: t('للجميع', 'Everyone'),
};

export const AMENITIES = {
  wifi: { label: t('إنترنت واي فاي', 'Wi-Fi'), icon: 'wifi' },
  ac: { label: t('مكيّف', 'Air conditioning'), icon: 'snow' },
  heating: { label: t('تدفئة', 'Heating'), icon: 'flame' },
  kitchen: { label: t('مطبخ', 'Kitchen'), icon: 'kitchen' },
  washer: { label: t('غسالة', 'Washing machine'), icon: 'washer' },
  parking: { label: t('موقف سيارة', 'Parking'), icon: 'car' },
  furnished: { label: t('مفروش', 'Furnished'), icon: 'sofa' },
  private_bathroom: { label: t('حمّام خاص', 'Private bathroom'), icon: 'bath' },
  study_desk: { label: t('مكتب دراسة', 'Study desk'), icon: 'desk' },
  water_heater: { label: t('سخّان ماء', 'Water heater'), icon: 'drop' },
  balcony: { label: t('شرفة', 'Balcony'), icon: 'sun' },
  elevator: { label: t('مصعد', 'Elevator'), icon: 'elevator' },
};

export const LISTING_STATUS = {
  draft: { label: t('مسودة', 'Draft'), cls: '' },
  pending: { label: t('قيد المراجعة', 'In review'), cls: 'badge-accent' },
  published: { label: t('منشور', 'Published'), cls: 'badge-primary' },
  rejected: { label: t('مرفوض', 'Rejected'), cls: 'badge-red' },
  paused: { label: t('متوقف مؤقتاً', 'Paused'), cls: 'badge-blue' },
};

export const BOOKING_STATUS = {
  requested: { label: t('بانتظار ردّ المالك', 'Waiting for owner'), cls: 'badge-accent' },
  accepted: { label: t('مؤكَّد', 'Confirmed'), cls: 'badge-primary' },
  declined: { label: t('مرفوض', 'Declined'), cls: 'badge-red' },
  cancelled: { label: t('ملغى', 'Cancelled'), cls: 'badge-red' },
  expired: { label: t('انتهت المهلة', 'Expired'), cls: '' },
  completed: { label: t('مكتمل', 'Completed'), cls: 'badge-blue' },
};

export const ROLES = { student: t('طالب', 'Student'), owner: t('مالك سكن', 'Owner'), admin: t('مشرف', 'Admin') };

/** University / city names: universities have name_ar/name_en and city_ar/city_en; listing_cards has
 *  university_name/university_name_en and city/city_en. */
export const uniName = (u) => (u ? pick(u.name_ar, u.name_en) : '');
export const uniCity = (u) => (u ? pick(u.city_ar, u.city_en) : '');
export const cardUniName = (c) => (c ? pick(c.university_name, c.university_name_en) : '');
export const cardCity = (c) => (c ? pick(c.city, c.city_en) : '');

/** First name for greetings; keeps a kunya together ("أبو أحمد", "أم محمد"). Mirrors public_profiles. */
export function firstName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return ['أبو', 'ابو', 'أم', 'ام'].includes(parts[0]) && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0];
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  // Arabic letters don't read well as two initials: use one (the name after "أبو"/"أم").
  if (/[\u0600-\u06FF]/.test(parts[0])) return (['أبو', 'ابو', 'أم', 'ام'].includes(parts[0]) && parts[1] ? parts[1] : parts[0])[0];
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Palestinian mobile numbers (059/056) → +970; other 05x → +972. */
export function whatsappLink(phone, text = '') {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = (/^05[69]/.test(digits) ? '970' : '972') + digits.slice(1);
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
