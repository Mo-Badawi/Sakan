// Formatting and Arabic labels shared across the UI.

const LOCALE = 'ar-u-nu-latn'; // Arabic text with Western digits, as used locally.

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
export const fmtRange = (a, b) => `${fmtShort(a)} ← ${fmtShort(b)}`;

export function nightsLabel(n) {
  if (n === 1) return 'ليلة واحدة';
  if (n === 2) return 'ليلتان';
  if (n >= 3 && n <= 10) return `${n} ليالٍ`;
  return `${n} ليلة`;
}

export function timeAgo(ts) {
  const s = Math.round((Date.now() - new Date(ts)) / 1000);
  if (s < 60) return 'الآن';
  const m = Math.round(s / 60);
  if (m < 60) return `منذ ${m} د`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${h} س`;
  const d = Math.round(h / 24);
  if (d < 30) return `منذ ${d} يوم`;
  return fmtDateTime(ts);
}

export function timeLeft(ts) {
  const ms = new Date(ts) - Date.now();
  if (ms <= 0) return 'انتهت المهلة';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `متبقٍ ${h} س ${m} د` : `متبقٍ ${m} د`;
}

export const distanceLabel = (m) => {
  if (m == null) return null;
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
  room: 'غرفة خاصة',
  shared_room: 'سرير في غرفة مشتركة',
  studio: 'استوديو',
  apartment: 'شقة كاملة',
};

export const GENDERS = {
  female: 'للطالبات فقط',
  male: 'للطلاب فقط',
  any: 'للجميع',
};

export const AMENITIES = {
  wifi: { label: 'إنترنت واي فاي', icon: 'wifi' },
  ac: { label: 'مكيّف', icon: 'snow' },
  heating: { label: 'تدفئة', icon: 'flame' },
  kitchen: { label: 'مطبخ', icon: 'kitchen' },
  washer: { label: 'غسالة', icon: 'washer' },
  parking: { label: 'موقف سيارة', icon: 'car' },
  furnished: { label: 'مفروش', icon: 'sofa' },
  private_bathroom: { label: 'حمّام خاص', icon: 'bath' },
  study_desk: { label: 'مكتب دراسة', icon: 'desk' },
  water_heater: { label: 'سخّان ماء', icon: 'drop' },
  balcony: { label: 'شرفة', icon: 'sun' },
  elevator: { label: 'مصعد', icon: 'elevator' },
};

export const LISTING_STATUS = {
  draft: { label: 'مسودة', cls: '' },
  pending: { label: 'قيد المراجعة', cls: 'badge-accent' },
  published: { label: 'منشور', cls: 'badge-olive' },
  rejected: { label: 'مرفوض', cls: 'badge-red' },
  paused: { label: 'متوقف مؤقتاً', cls: 'badge-blue' },
};

export const BOOKING_STATUS = {
  requested: { label: 'بانتظار ردّ المالك', cls: 'badge-accent' },
  accepted: { label: 'مؤكَّد', cls: 'badge-olive' },
  declined: { label: 'مرفوض', cls: 'badge-red' },
  cancelled: { label: 'ملغى', cls: 'badge-red' },
  expired: { label: 'انتهت المهلة', cls: '' },
  completed: { label: 'مكتمل', cls: 'badge-blue' },
};

export const ROLES = { student: 'طالب', owner: 'مالك سكن', admin: 'مشرف' };

/** First name for greetings; keeps a kunya together ("أبو أحمد", "أم محمد"). Mirrors public_profiles. */
export function firstName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return ['أبو', 'ابو', 'أم', 'ام'].includes(parts[0]) && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0];
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '؟';
  return parts.slice(0, 2).map((p) => p[0]).join('');
}

/** Palestinian mobile numbers (059/056) → +970; other 05x → +972. */
export function whatsappLink(phone, text = '') {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = (/^05[69]/.test(digits) ? '970' : '972') + digits.slice(1);
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
