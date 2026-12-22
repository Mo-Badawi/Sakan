import { test, expect } from '@playwright/test';
import { createUser, createPublishedListing, login, logout, pickDates, seedPhoto, service, day } from './helpers.js';

test('full journey: owner lists → admin approves → student requests → owner accepts → contact unlocked', async ({ page }) => {
  test.slow();
  const owner = await createUser('owner', { name: 'أبو خالد التجريبي', phone: '0599444555' });
  const admin = await createUser('student', { admin: true, name: 'مشرف تجريبي' });
  const student = await createUser('student', { name: 'هبة الطالبة', phone: '0597000111' });
  const title = `غرفة رحلة كاملة ${Date.now()}`;

  // 1. Owner creates a listing (step 1: details).
  await login(page, owner);
  await page.goto('/#/owner/listings/new');
  await page.getByLabel('عنوان الإعلان').fill(title);
  await page.getByLabel('نوع السكن').selectOption('studio');
  await page.getByLabel('مخصّص لـ').selectOption('female');
  await page.getByLabel('أقرب جامعة').selectOption({ label: 'جامعة النجاح الوطنية – نابلس' });
  await page.getByLabel('المنطقة / الحي').fill('رفيديا');
  await page.getByLabel('المسافة عن الجامعة').fill('350');
  await page.getByLabel('سعر الليلة').fill('45');
  await page.getByLabel('سعر الأسبوع (اختياري)').fill('250');
  await page.getByLabel('حمّام خاص').check();
  await page.getByLabel('وصف السكن').fill('استوديو هادئ للطالبات قرب الجامعة.');
  await page.getByRole('button', { name: 'حفظ والمتابعة لإضافة الصور' }).click();
  await expect(page).toHaveURL(/\/owner\/listings\/.+\/edit/);
  const listingId = page.url().match(/listings\/([^/]+)\/edit/)[1];

  // Submitting needs 3 photos.
  await expect(page.getByRole('button', { name: 'إرسال للمراجعة' })).toBeDisabled();
  await page.locator('#photo-input').setInputFiles([seedPhoto('room-2-bed.jpg'), seedPhoto('room-2-desk.jpg'), seedPhoto('room-2-sofa.jpg')]);
  await expect(page.locator('.photo-tile')).toHaveCount(3);
  await expect(page.locator('.photo-tile').first().locator('.cover-flag')).toBeVisible();
  // Make the 3rd photo the cover.
  await page.locator('.photo-tile').nth(2).getByRole('button', { name: 'اجعلها الغلاف' }).click();
  await expect(page.locator('.photo-tile img').first()).toHaveAttribute('src', /\.jpg$/);
  await page.getByRole('button', { name: 'إرسال للمراجعة' }).click();
  await expect(page).toHaveURL(/#\/owner\/listings$/);
  await expect(page.locator(`[data-listing="${listingId}"]`)).toContainText('قيد المراجعة');

  // Not visible to the public yet.
  await logout(page);
  await page.goto(`/#/listing/${listingId}`);
  await expect(page.getByText('السكن غير موجود')).toBeVisible();

  // 2. Admin reviews and publishes.
  await login(page, admin);
  await page.goto('/#/admin/listings');
  const row = page.locator(`[data-listing="${listingId}"]`);
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'نشر' }).click();
  await expect(page.getByText('تم نشر الإعلان وإبلاغ المالك')).toBeVisible();

  // 3. Student finds it and requests 2 nights.
  await logout(page);
  await login(page, student);
  await page.goto('/');
  await page.getByPlaceholder(/ابحث بالاسم أو المنطقة/).fill(title);
  await expect(page.locator('.listing-card')).toHaveCount(1);
  await page.locator('.listing-card a', { hasText: title }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await pickDates(page, day(5), day(7));
  await expect(page.locator('#total')).toHaveText('90 ₪');
  await page.getByLabel('رسالة للمالك (اختياري)').fill('أداوم يومي الأحد والإثنين.');
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
  await expect(page).toHaveURL(/#\/bookings\/.+/);
  await expect(page.getByRole('status').filter({ hasText: 'تم إرسال طلبك' })).toBeVisible(); // celebration
  await expect(page.getByText('بانتظار ردّ المالك').first()).toBeVisible();
  await expect(page.getByText('يظهر رقم الهاتف بعد قبول الحجز')).toBeVisible();
  const bookingUrl = page.url();
  expect(bookingUrl).not.toContain('sent='); // celebrates once, not on every visit

  // 4. Owner gets a notification and accepts.
  await logout(page);
  await login(page, owner);
  await expect(page.locator('#topbar-actions .icon-btn .dot')).toBeVisible();
  await page.goto('/#/notifications');
  await expect(page.getByText('طلب حجز جديد')).toBeVisible();
  await expect(page.getByText('تم نشر إعلانك')).toBeVisible();
  await page.goto('/#/owner');
  await expect(page.getByText('أداوم يومي الأحد والإثنين.')).toBeVisible();
  await page.getByRole('button', { name: 'قبول' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'قبول' }).click();
  await expect(page.getByText('تم قبول الحجز')).toBeVisible();

  // 5. Student now sees the confirmation and the owner's WhatsApp.
  await logout(page);
  await login(page, student);
  await page.goto(bookingUrl.replace(/^.*#/, '/#'));
  await expect(page.getByText('تم تأكيد حجزك!')).toBeVisible();
  const wa = page.getByRole('link', { name: 'واتساب' });
  await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/970599444555/);
  await expect(page.getByText('0599444555')).toBeVisible();

  // The booked nights are now closed for everyone else.
  await page.goto(`/#/listing/${listingId}`);
  await expect(page.locator(`#calendar .cal-day[data-date="${day(5)}"]`)).toBeDisabled();
});

test('owner declines a request with a reason the student can read', async ({ page }) => {
  const { owner, listing } = await createPublishedListing();
  const student = await createUser('student');
  await login(page, student);
  await page.goto(`/#/listing/${listing.id}`);
  await pickDates(page, day(10), day(11));
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
  await expect(page).toHaveURL(/#\/bookings\/.+/);

  await logout(page);
  await login(page, owner);
  await page.goto('/#/owner/bookings');
  await page.getByRole('button', { name: 'رفض' }).first().click();
  await page.getByRole('dialog').getByLabel(/السبب/).fill('السكن قيد الصيانة في هذه الفترة');
  await page.getByRole('dialog').getByRole('button', { name: 'رفض' }).click();
  await expect(page.getByText('تم رفض الطلب')).toBeVisible();

  await logout(page);
  await login(page, student);
  await page.goto('/#/bookings?tab=closed');
  await page.locator('.booking-row').first().click();
  await expect(page.getByText('سبب الرفض: السكن قيد الصيانة في هذه الفترة')).toBeVisible();
  await page.goto('/#/notifications');
  await expect(page.getByText('تم رفض طلب الحجز')).toBeVisible();
});

test('student cancels a pending request; it moves to the cancelled tab', async ({ page }) => {
  const { listing } = await createPublishedListing();
  const student = await createUser('student');
  await login(page, student);
  await page.goto(`/#/listing/${listing.id}`);
  await pickDates(page, day(20), day(22));
  await page.getByRole('button', { name: 'أرسل طلب الحجز' }).click();
  await expect(page).toHaveURL(/#\/bookings\/.+/);
  await page.getByRole('button', { name: 'إلغاء الحجز' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'إلغاء الحجز' }).click();
  await expect(page.getByText('تم إلغاء الحجز')).toBeVisible();
  await page.goto('/#/bookings');
  await expect(page.getByText('لا توجد حجوزات قادمة')).toBeVisible();
  await page.getByRole('tab', { name: /الملغاة/ }).click();
  await expect(page.locator('.booking-row')).toHaveCount(1);
});

test('admin rejects a listing; owner sees the reason, edits and resubmits', async ({ page }) => {
  const owner = await createUser('owner');
  const admin = await createUser('student', { admin: true });
  const { data: l } = await service.from('listings').insert({
    owner_id: owner.id, title: 'إعلان سيُرفض أولاً', university_id: 1, area: 'رفيديا', price_night: 30, status: 'pending',
  }).select().single();
  for (const [i, f] of ['room-4-bed.jpg', 'room-4-desk.jpg', 'room-4-sofa.jpg'].entries()) {
    await service.from('listing_photos').insert({ listing_id: l.id, path: `${owner.id}/${l.id}/${f}`, position: i });
  }

  await login(page, admin);
  await page.goto(`/#/listing/${l.id}`);
  await page.locator('#moderation').getByRole('button', { name: 'رفض' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'رفض' }).click();
  await expect(page.getByRole('dialog').getByText('هذا الحقل مطلوب.')).toBeVisible();
  await page.getByRole('dialog').getByLabel('سبب الرفض (يظهر للمالك)').fill('أضف صورة للحمام');
  await page.getByRole('dialog').getByRole('button', { name: 'رفض' }).click();
  await expect(page.getByText('تم رفض الإعلان وإبلاغ المالك')).toBeVisible();

  await logout(page);
  await login(page, owner);
  await page.goto('/#/owner');
  await expect(page.getByText('مرفوض – عدّله وأعد إرساله')).toBeVisible();
  await page.goto(`/#/owner/listings/${l.id}/edit`);
  await expect(page.getByText('أضف صورة للحمام')).toBeVisible();
  await page.getByLabel('عنوان الإعلان').fill('إعلان بعد التعديل');
  await page.getByRole('button', { name: 'حفظ التغييرات' }).click();
  await expect(page.getByText('تم حفظ التغييرات')).toBeVisible();
  await page.getByRole('button', { name: 'إرسال للمراجعة' }).click();
  await expect(page.locator(`[data-listing="${l.id}"]`)).toContainText('قيد المراجعة');
});

test('listing form validates prices and required fields', async ({ page }) => {
  const owner = await createUser('owner');
  await login(page, owner);
  await page.goto('/#/owner/listings/new');
  await page.getByLabel('عنوان الإعلان').fill('غر');
  await page.getByLabel('سعر الليلة').fill('40');
  await page.getByLabel('سعر الأسبوع (اختياري)').fill('300');
  await page.getByRole('button', { name: 'حفظ والمتابعة لإضافة الصور' }).click();
  await expect(page.getByText('العنوان بين 5 و80 حرفاً.')).toBeVisible();
  await expect(page.getByText('أدخل اسم المنطقة أو الحي.')).toBeVisible();
  await expect(page.getByText('يجب أن يكون أقل من سعر 7 ليالٍ ليكون خصماً.')).toBeVisible();
  // Values typed so far are kept after validation.
  await expect(page.getByLabel('سعر الليلة')).toHaveValue('40');
});

test('owner closes dates in the calendar and students can no longer pick them', async ({ page }) => {
  const { owner, listing } = await createPublishedListing();
  await login(page, owner);
  await page.goto(`/#/owner/listings/${listing.id}/calendar`);
  await page.locator(`#cal .cal-day[data-date="${day(8)}"]`).click();
  await page.locator(`#cal .cal-day[data-date="${day(11)}"]`).click();
  await page.getByLabel('ملاحظة لك (اختياري)').fill('عطلة');
  await page.getByRole('button', { name: 'إغلاق هذه الأيام' }).click();
  await expect(page.getByText('تم إغلاق الأيام')).toBeVisible();
  await expect(page.locator('#blocks')).toContainText('عطلة');

  const student = await createUser('student');
  await logout(page);
  await login(page, student);
  await page.goto(`/#/listing/${listing.id}`);
  for (const d of [8, 9, 10]) await expect(page.locator(`#calendar .cal-day[data-date="${day(d)}"]`)).toBeDisabled();
  // A stay can still end on the first closed day (check-out is exclusive).
  await page.locator(`#calendar .cal-day[data-date="${day(6)}"]`).click();
  await expect(page.locator(`#calendar .cal-day[data-date="${day(8)}"]`)).toBeEnabled();
  await expect(page.locator(`#calendar .cal-day[data-date="${day(9)}"]`)).toBeDisabled();
});

test('after a completed stay the student leaves a review that appears on the listing', async ({ page }) => {
  const { owner, listing } = await createPublishedListing();
  const student = await createUser('student', { name: 'نور الهدى' });
  const { data: b } = await service.from('bookings').insert({
    listing_id: listing.id, student_id: student.id, owner_id: owner.id, check_in: day(-4), check_out: day(-2),
    price_night: 40, total: 80, commission_rate: 0.08, commission_amount: 6.4, status: 'completed',
    expires_at: new Date().toISOString(), responded_at: new Date().toISOString(),
  }).select().single();

  await login(page, student);
  await page.goto('/#/bookings?tab=past');
  await page.locator(`[data-booking="${b.id}"]`).click();
  await page.getByRole('button', { name: 'نشر التقييم' }).click();
  await expect(page.getByText('اختر عدد النجوم أولاً.')).toBeVisible();
  await page.getByRole('button', { name: '4 من 5' }).click();
  await page.getByLabel('تعليقك (اختياري)').fill('مكان مريح وقريب من الجامعة');
  await page.getByRole('button', { name: 'نشر التقييم' }).click();
  await expect(page.getByText('شكراً لتقييمك!')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'تقييمك' })).toBeVisible();

  await page.goto(`/#/listing/${listing.id}`);
  await expect(page.getByText('مكان مريح وقريب من الجامعة')).toBeVisible();
  await expect(page.locator('.review strong')).toHaveText('نور');
});

test('favorites persist across visits', async ({ page }) => {
  const title = `سكن للمفضلة ${Date.now()}`;
  const { listing } = await createPublishedListing({ title });
  const student = await createUser('student');
  await login(page, student);
  await page.goto(`/#/listing/${listing.id}`);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.locator('.gallery .fav-btn').click();
  await expect(page.getByText('أُضيف إلى المفضلة')).toBeVisible();
  await page.reload();
  await page.goto('/#/favorites');
  await expect(page.getByText(title)).toBeVisible();
  await page.locator('.listing-card', { hasText: title }).locator('.fav-btn').click();
  await expect(page.getByText(title)).toHaveCount(0);
});

test('admin verifies an owner and records commission collection', async ({ page }) => {
  const { owner, listing } = await createPublishedListing();
  const student = await createUser('student');
  const admin = await createUser('student', { admin: true });
  await service.from('bookings').insert({
    listing_id: listing.id, student_id: student.id, owner_id: owner.id, check_in: day(-6), check_out: day(-3),
    price_night: 40, total: 120, commission_rate: 0.08, commission_amount: 9.6, status: 'completed',
    expires_at: new Date().toISOString(),
  });

  await login(page, admin);
  await page.goto('/#/admin/users');
  await page.getByPlaceholder('ابحث بالاسم أو البريد أو الهاتف').fill(owner.email);
  const r = page.locator(`tr[data-user="${owner.id}"]`);
  await r.getByRole('button', { name: 'توثيق' }).click();
  await expect(page.getByText('تم توثيق المالك')).toBeVisible();
  await expect(r).toContainText('موثّق');

  await page.goto('/#/admin/commissions');
  const settle = page.locator(`[data-settle="${owner.id}"]`);
  await expect(settle).toBeVisible();
  await settle.click();
  await page.getByRole('dialog').getByRole('button', { name: 'تسجيل' }).click();
  await expect(page.getByText('تم تسجيل التحصيل')).toBeVisible();
  await expect(page.locator(`[data-settle="${owner.id}"]`)).toHaveCount(0);
});

test('admin creates a listing on behalf of an owner', async ({ page }) => {
  const owner = await createUser('owner', { name: 'الحاج يوسف' });
  const admin = await createUser('student', { admin: true });
  await login(page, admin);
  await page.goto('/#/owner/listings/new');
  await page.getByLabel('حساب المالك').selectOption({ value: owner.id });
  await page.getByLabel('عنوان الإعلان').fill('غرفة أضافها المشرف للحاج يوسف');
  await page.getByLabel('أقرب جامعة').selectOption({ label: 'جامعة النجاح الوطنية – نابلس' });
  await page.getByLabel('المنطقة / الحي').fill('الطور');
  await page.getByLabel('سعر الليلة').fill('30');
  await page.getByRole('button', { name: 'حفظ والمتابعة لإضافة الصور' }).click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.locator('#photo-input').setInputFiles([seedPhoto('room-5-bed.jpg'), seedPhoto('room-5-desk.jpg'), seedPhoto('room-5-sofa.jpg')]);
  await expect(page.locator('.photo-tile')).toHaveCount(3);
  await page.getByRole('button', { name: 'نشر مباشرة (مشرف)' }).click();
  await expect(page.getByText('الإعلان منشور').first()).toBeVisible();

  await logout(page);
  await login(page, { ...owner });
  await page.goto('/#/owner/listings');
  await expect(page.getByText('غرفة أضافها المشرف للحاج يوسف')).toBeVisible();
  await expect(page.locator('.list-item').first()).toContainText('منشور');
});
