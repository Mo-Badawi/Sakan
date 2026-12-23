// Database error codes (raised in supabase/migrations/*_logic.sql) → messages in the user's language.
import { t } from './i18n.js';

const MESSAGES = {
  AUTH_REQUIRED: t('يجب تسجيل الدخول أولاً.', 'Please log in first.'),
  STUDENTS_ONLY: t('الحجز متاح لحسابات الطلاب فقط.', 'Only student accounts can book.'),
  PHONE_REQUIRED: t('أضف رقم هاتفك في حسابك قبل الحجز، ليتمكّن المالك من التواصل معك.',
    'Add your phone number in your account before booking, so the owner can reach you.'),
  DEMO_LISTING: t('هذا إعلان تجريبي ولا يمكن حجزه.', 'This is a sample listing and can\'t be booked.'),
  LISTING_UNAVAILABLE: t('هذا السكن غير متاح للحجز حالياً.', 'This place cannot be booked right now.'),
  OWN_LISTING: t('لا يمكنك حجز سكنك الخاص.', 'You cannot book your own place.'),
  INVALID_DATES: t('تواريخ غير صحيحة.', 'Those dates are not valid.'),
  DATE_IN_PAST: t('لا يمكن الحجز بتاريخ مضى.', 'You cannot book a date in the past.'),
  DATE_TOO_FAR: t('يمكن الحجز حتى سنة من اليوم فقط.', 'You can book up to one year ahead.'),
  MIN_NIGHTS: t('عدد الليالي أقل من الحد الأدنى لهذا السكن.', 'This place needs a longer stay.'),
  MAX_NIGHTS: t('عدد الليالي أكثر من الحد المسموح.', 'That stay is longer than allowed.'),
  TOO_MANY_GUESTS: t('عدد الأشخاص أكبر من سعة السكن.', 'Too many guests for this place.'),
  DATES_UNAVAILABLE: t('بعض هذه الليالي محجوزة أو مغلقة. اختر تواريخ أخرى.',
    'Some of these nights are booked or closed. Please pick other dates.'),
  DUPLICATE_REQUEST: t('لديك طلب قائم لهذا السكن في نفس التواريخ.', 'You already have a request for this place on these dates.'),
  TOO_MANY_REQUESTS: t('لديك عدة طلبات بانتظار الرد. انتظر الرد أو ألغِ أحدها.',
    'You have several requests waiting. Wait for a reply or cancel one.'),
  NOT_FOUND: t('العنصر غير موجود أو لا تملك صلاحية الوصول إليه.', 'Not found, or you do not have access.'),
  INVALID_STATUS_TRANSITION: t('لا يمكن تنفيذ هذا الإجراء في الحالة الحالية.', 'That action is not possible right now.'),
  CANNOT_CANCEL: t('لا يمكن إلغاء هذا الحجز الآن.', 'This booking cannot be cancelled now.'),
  ROLE_CHANGE_FORBIDDEN: t('لا يمكنك تغيير نوع الحساب.', 'You cannot change the account type.'),
  OWNER_REQUIRED: t('يجب أن يكون صاحب الإعلان حساب مالك.', 'The listing must belong to an owner account.'),
  ADMIN_ONLY: t('هذه الصفحة للمشرفين فقط.', 'This page is for admins only.'),
  DATES_TAKEN: t('تم حجز هذه التواريخ لطالب آخر.', 'These dates were booked by another student.'),
  PREVIEW_MODE: t('هذه نسخة عرض للتصفح فقط. الحسابات والحجز تعمل بعد ربط قاعدة البيانات.',
    'This is a browse-only preview. Accounts and booking work once the database is connected.'),
};

const AUTH_MESSAGES = [
  [/invalid login credentials/i, t('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'Wrong email or password.')],
  [/email not confirmed/i, t('لم يتم تأكيد بريدك بعد. افتح الرسالة التي أرسلناها إليك.', 'Your email is not confirmed yet. Open the email we sent you.')],
  [/already registered|already been registered/i, t('هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من ذلك.', 'This email already has an account. Log in instead.')],
  [/password should be at least|weak password/i, t('كلمة المرور قصيرة جداً (8 أحرف على الأقل).', 'Password is too short (at least 8 characters).')],
  [/rate limit|too many/i, t('محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.', 'Too many attempts. Wait a moment and try again.')],
  [/failed to fetch|network/i, t('تعذّر الاتصال بالخادم. تحقق من الإنترنت.', 'Could not reach the server. Check your internet.')],
  [/row-level security|permission denied/i, t('لا تملك صلاحية تنفيذ هذا الإجراء.', 'You are not allowed to do that.')],
  [/no_double_booking/i, MESSAGES.DATES_UNAVAILABLE],
  [/payload too large|exceeded the maximum/i, t('حجم الصورة كبير جداً.', 'That photo is too large.')],
];

export function errorMessage(err) {
  const msg = typeof err === 'string' ? err : err?.message || '';
  if (MESSAGES[msg]) return MESSAGES[msg];
  for (const [re, text] of AUTH_MESSAGES) if (re.test(msg)) return text;
  console.error(err);
  return t('حدث خطأ غير متوقع. حاول مرة أخرى.', 'Something went wrong. Please try again.');
}

export const reasonText = (code) => MESSAGES[code] || code;
