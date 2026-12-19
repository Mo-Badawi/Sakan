// Database error codes (raised in supabase/migrations/*_logic.sql) → Arabic messages.

const MESSAGES = {
  AUTH_REQUIRED: 'يجب تسجيل الدخول أولاً.',
  STUDENTS_ONLY: 'الحجز متاح لحسابات الطلاب فقط.',
  PHONE_REQUIRED: 'أضف رقم هاتفك في حسابك قبل الحجز، ليتمكّن المالك من التواصل معك.',
  LISTING_UNAVAILABLE: 'هذا السكن غير متاح للحجز حالياً.',
  OWN_LISTING: 'لا يمكنك حجز سكنك الخاص.',
  INVALID_DATES: 'تواريخ غير صحيحة.',
  DATE_IN_PAST: 'لا يمكن الحجز بتاريخ مضى.',
  DATE_TOO_FAR: 'يمكن الحجز حتى سنة من اليوم فقط.',
  MIN_NIGHTS: 'عدد الليالي أقل من الحد الأدنى لهذا السكن.',
  MAX_NIGHTS: 'عدد الليالي أكثر من الحد المسموح.',
  TOO_MANY_GUESTS: 'عدد الأشخاص أكبر من سعة السكن.',
  DATES_UNAVAILABLE: 'بعض هذه الليالي محجوزة أو مغلقة. اختر تواريخ أخرى.',
  DUPLICATE_REQUEST: 'لديك طلب قائم لهذا السكن في نفس التواريخ.',
  TOO_MANY_REQUESTS: 'لديك عدة طلبات بانتظار الرد. انتظر الرد أو ألغِ أحدها.',
  NOT_FOUND: 'العنصر غير موجود أو لا تملك صلاحية الوصول إليه.',
  INVALID_STATUS_TRANSITION: 'لا يمكن تنفيذ هذا الإجراء في الحالة الحالية.',
  CANNOT_CANCEL: 'لا يمكن إلغاء هذا الحجز الآن.',
  ROLE_CHANGE_FORBIDDEN: 'لا يمكنك تغيير نوع الحساب.',
  OWNER_REQUIRED: 'يجب أن يكون صاحب الإعلان حساب مالك.',
  ADMIN_ONLY: 'هذه الصفحة للمشرفين فقط.',
  DATES_TAKEN: 'تم حجز هذه التواريخ لطالب آخر.',
  PREVIEW_MODE: 'هذه نسخة عرض للتصفح فقط. الحسابات والحجز تعمل بعد ربط قاعدة البيانات.',
};

const AUTH_MESSAGES = [
  [/invalid login credentials/i, 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'],
  [/email not confirmed/i, 'لم يتم تأكيد بريدك بعد. افتح الرسالة التي أرسلناها إليك.'],
  [/already registered|already been registered/i, 'هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من ذلك.'],
  [/password should be at least|weak password/i, 'كلمة المرور قصيرة جداً (8 أحرف على الأقل).'],
  [/rate limit|too many/i, 'محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.'],
  [/failed to fetch|network/i, 'تعذّر الاتصال بالخادم. تحقق من الإنترنت.'],
  [/row-level security|permission denied/i, 'لا تملك صلاحية تنفيذ هذا الإجراء.'],
  [/no_double_booking/i, MESSAGES.DATES_UNAVAILABLE],
  [/payload too large|exceeded the maximum/i, 'حجم الصورة كبير جداً.'],
];

export function errorMessage(err) {
  const msg = typeof err === 'string' ? err : err?.message || '';
  if (MESSAGES[msg]) return MESSAGES[msg];
  for (const [re, text] of AUTH_MESSAGES) if (re.test(msg)) return text;
  console.error(err);
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.';
}

export const reasonText = (code) => MESSAGES[code] || code;
